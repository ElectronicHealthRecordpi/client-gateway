import {
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import type { Request } from 'express';
import { catchError } from 'rxjs';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { NATS_SERVICE } from 'src/config/services';

@UseGuards(AuthGuard, RoleGuard)
@Controller('notifications')
export class NotificationsController {
    constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) { }

    // GET /api/notifications — my notifications (paginated, incl. unread count)
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get()
    findMy(@Req() req: Request, @Query('page') page?: string, @Query('limit') limit?: string) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send(
                { cmd: 'find-my-notifications' },
                { userId: user.id, page: Number(page) || 1, limit: Number(limit) || 10 },
            )
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/notifications/unread-count — badge counter
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get('unread-count')
    unreadCount(@Req() req: Request) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'get-unread-notifications-count' }, { userId: user.id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // PATCH /api/notifications/read-all — mark every notification as read
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Patch('read-all')
    markAllRead(@Req() req: Request) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'mark-all-notifications-read' }, { userId: user.id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // PATCH /api/notifications/:id/read — mark one notification as read
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Patch(':id/read')
    markRead(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Req() req: Request) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'mark-notification-read' }, { id, userId: user.id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }
}
