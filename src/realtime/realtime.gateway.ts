// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Realtime — Socket.IO entry point
//
// • Authentication: the JWT travels in the handshake `auth.token` (never in the
//   URL, so it does not end up in access logs) and is verified by auth-ms.
// • Authorization: each socket only joins its own room `user:<profileId>`.
//   Clients cannot join rooms or emit business events; the server only pushes.
// • The socket is closed when the JWT expires; the client reconnects with a
//   fresh token or stays disconnected after logout.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
    OnGatewayConnection,
    OnGatewayDisconnect,
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
import type { IncomingMessage } from 'http';
import { firstValueFrom, timeout } from 'rxjs';
import type { Server, Socket } from 'socket.io';

import { envs } from 'src/config/envs';
import { NATS_SERVICE } from 'src/config/services';

export const REALTIME_PATH = '/api/socket.io';

interface SocketUser {
    id: string;
    role: string;
}

const userRoom = (userId: string) => `user:${userId}`;

/** Reads `exp` from an already-verified JWT (auth-ms strips it from its reply). */
function tokenExpiry(token: string): number | null {
    try {
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { exp?: unknown };
        return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
        return null;
    }
}

@WebSocketGateway({
    path: REALTIME_PATH,
    cors: { origin: envs.wsAllowedOrigins.length ? envs.wsAllowedOrigins : true },
    // Origin allowlist also applies to the websocket upgrade, which CORS does not cover.
    allowRequest: (req: IncomingMessage, callback: (err: string | null | undefined, success: boolean) => void) => {
        const origin = req.headers.origin;
        const allowed = !envs.wsAllowedOrigins.length || (!!origin && envs.wsAllowedOrigins.includes(origin));
        callback(null, allowed);
    },
    maxHttpBufferSize: 16 * 1024,
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly logger = new Logger(RealtimeGateway.name);
    private readonly expiryTimers = new Map<string, NodeJS.Timeout>();

    @WebSocketServer()
    private server!: Server;

    constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

    async handleConnection(socket: Socket): Promise<void> {
        const auth = socket.handshake.auth as { token?: unknown } | undefined;
        const token = typeof auth?.token === 'string' ? auth.token : undefined;
        if (!token) return this.reject(socket, 'unauthorized');

        let user: SocketUser;
        try {
            const verified = await firstValueFrom(
                this.client.send<{ sub?: string; id?: string; role?: string }>({ cmd: 'auth.verify.token' }, { token }).pipe(timeout(5000)),
            );
            const id = verified?.id ?? verified?.sub;
            if (!id || !verified?.role) return this.reject(socket, 'unauthorized');
            user = { id, role: verified.role };
        } catch {
            return this.reject(socket, 'unauthorized');
        }

        const room = userRoom(user.id);
        const existing = await this.server.in(room).fetchSockets();
        if (existing.length >= envs.wsMaxConnectionsPerUser) {
            return this.reject(socket, 'too_many_connections');
        }

        (socket.data as { user?: SocketUser }).user = user;
        await socket.join(room);

        const expiresAt = tokenExpiry(token);
        if (expiresAt) {
            const ms = Math.max(0, expiresAt - Date.now());
            this.expiryTimers.set(
                socket.id,
                setTimeout(() => {
                    socket.emit('session:expired');
                    socket.disconnect(true);
                }, ms),
            );
        }
        socket.emit('session:ready', { userId: user.id });
    }

    handleDisconnect(socket: Socket): void {
        const timer = this.expiryTimers.get(socket.id);
        if (timer) clearTimeout(timer);
        this.expiryTimers.delete(socket.id);
    }

    /** Pushes an event to every open session of a user. */
    emitToUser(userId: string | undefined, event: string, payload: unknown): void {
        if (!userId || !this.server) return;
        this.server.to(userRoom(userId)).emit(event, payload);
    }

    private reject(socket: Socket, reason: string): void {
        socket.emit('session:error', { reason });
        socket.disconnect(true);
    }
}
