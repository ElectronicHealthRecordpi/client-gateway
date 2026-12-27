// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Messaging — patient ↔ doctor conversations (→ chat-ms)
//
// The caller identity (`actor`) is always taken from the verified JWT; ids in
// the URL only select a resource, and chat-ms checks that the actor is one of
// its participants (404 otherwise).
// ─────────────────────────────────────────────────────────────────────────────

import {
    Body,
    Controller,
    Get,
    HttpCode,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import type { Request } from 'express';
import { catchError } from 'rxjs';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { NATS_SERVICE } from 'src/config/services';
import { ListMessagesQueryDto, MessagingSearchDto, OpenConversationDto, SendMessageDto } from './dto/messaging.dto';

interface Actor {
    profileId: string;
    role: 'PATIENT' | 'DOCTOR';
}

const uuid = new ParseUUIDPipe({ version: '4' });

@UseGuards(AuthGuard, RoleGuard)
@Roles('PATIENT', 'DOCTOR')
@Controller('messaging')
export class MessagingController {
    constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) { }

    private actor(req: Request): Actor {
        const { user } = req as Request & { user: { id: string; role: 'PATIENT' | 'DOCTOR' } };
        return { profileId: user.id, role: user.role };
    }

    private send(cmd: string, payload: object) {
        return this.client.send({ cmd }, payload).pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/messaging/unread-count — total unread messages (nav badge)
    @Get('unread-count')
    unreadCount(@Req() req: Request) {
        return this.send('messaging.unread.count', { actor: this.actor(req) });
    }

    // GET /api/messaging/contacts — people the caller is authorized to message
    @Get('contacts')
    contacts(@Req() req: Request, @Query() query: MessagingSearchDto) {
        return this.send('messaging.contacts.list', { actor: this.actor(req), search: query.search });
    }

    // GET /api/messaging/conversations — caller's conversations, most recent first
    @Get('conversations')
    conversations(@Req() req: Request, @Query() query: MessagingSearchDto) {
        return this.send('messaging.conversations.list', { actor: this.actor(req), search: query.search });
    }

    // POST /api/messaging/conversations — open (find or create) a conversation with a contact
    @Post('conversations')
    open(@Req() req: Request, @Body() dto: OpenConversationDto) {
        return this.send('messaging.conversation.open', { actor: this.actor(req), counterpartId: dto.counterpartId });
    }

    // GET /api/messaging/conversations/:id
    @Get('conversations/:id')
    conversation(@Req() req: Request, @Param('id', uuid) id: string) {
        return this.send('messaging.conversation.get', { actor: this.actor(req), conversationId: id });
    }

    // GET /api/messaging/conversations/:id/messages?before=&after=&limit=
    @Get('conversations/:id/messages')
    messages(@Req() req: Request, @Param('id', uuid) id: string, @Query() query: ListMessagesQueryDto) {
        return this.send('messaging.messages.list', {
            actor: this.actor(req),
            conversationId: id,
            before: query.before,
            after: query.after,
            limit: query.limit !== undefined ? Number(query.limit) : undefined,
        });
    }

    // POST /api/messaging/conversations/:id/messages
    @Post('conversations/:id/messages')
    sendMessage(@Req() req: Request, @Param('id', uuid) id: string, @Body() dto: SendMessageDto) {
        return this.send('messaging.message.send', {
            actor: this.actor(req),
            conversationId: id,
            body: dto.body,
            clientMessageId: dto.clientMessageId,
        });
    }

    // PATCH /api/messaging/conversations/:id/read — mark the counterpart's messages as read
    @Patch('conversations/:id/read')
    @HttpCode(200)
    markRead(@Req() req: Request, @Param('id', uuid) id: string) {
        return this.send('messaging.conversation.read', { actor: this.actor(req), conversationId: id });
    }
}
