// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Chat — HTTP endpoints that forward to chat-ms over NATS
//
// Three entry points:
//   POST /api/chat/messages             — generic send (caller assembles context)
//   POST /api/chat/patient/messages     — patient-assistant; gateway resolves
//                                         the patient's own clinical context
//                                         + upcoming appointments + disease
//                                         recommendations before forwarding
//   POST /api/chat/doctor/messages      — clinical-assistant; gateway resolves
//                                         the full medical history + patient
//                                         demographics before forwarding
//
// Role guards:
//   POST /api/chat/patient/messages     — PATIENT (own id only), DOCTOR, ADMIN
//   POST /api/chat/doctor/messages      — DOCTOR, ADMIN
// ─────────────────────────────────────────────────────────────────────────────

import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    ForbiddenException,
    Get,
    Inject,
    Param,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError } from 'rxjs';
import type { Request } from 'express';

import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { NATS_SERVICE } from 'src/config/services';

import { SendMessageDto } from './dto/send-message.dto';
import { ChatContextLoader } from './chat.context-loader';

interface AuthUser {
    id?: string;
    sub?: string;
    userName?: string;
    role?: string;
    profileId?: string;
    patientId?: string;
}

@UseGuards(AuthGuard, RoleGuard)
@Controller('chat')
export class ChatController {
    constructor(
        @Inject(NATS_SERVICE) private readonly client: ClientProxy,
        private readonly contextLoader: ChatContextLoader,
    ) {}

    // ── Helpers ────────────────────────────────────────────────────────────

    /**
     * Conversation owner = authenticated caller. Client-supplied owner ids are
     * ignored so a user cannot read or write another user's conversations.
     */
    private userId(req: Request): string {
        const u = (req as any).user as AuthUser | undefined;
        return u?.profileId ?? u?.patientId ?? u?.userName ?? u?.sub ?? 'anonymous';
    }

    private userRole(req: Request): string {
        return ((req as any).user as AuthUser | undefined)?.role ?? '';
    }

    private forwardToChatMs(cmd: string, payload: unknown) {
        return this.client
            .send({ cmd }, payload)
            .pipe(catchError(err => { throw new RpcException(err); }));
    }

    // ── Generic send (caller assembles context) ────────────────────────────

    @Roles('ADMIN', 'DOCTOR')
    @Post('messages')
    send(@Body() dto: SendMessageDto, @Req() req: Request) {
        const ownerId = this.userId(req);
        return this.forwardToChatMs('chat.send', { ...dto, ownerId });
    }

    // ── Patient-assistant ──────────────────────────────────────────────────

    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Post('patient/messages')
    async sendPatientMessage(@Body() dto: SendMessageDto, @Req() req: Request) {
        const u = (req as any).user as AuthUser;
        const requestedPatientId = dto.patientId;
        // PATIENT can only chat about themselves.
        let effectivePatientId = requestedPatientId;
        if (this.userRole(req) === 'PATIENT') {
            const selfId = u?.patientId ?? u?.id ?? u?.sub;
            if (requestedPatientId && requestedPatientId !== selfId) {
                throw new ForbiddenException(
                    'Un paciente solo puede consultar su propio asistente.',
                );
            }
            if (!effectivePatientId) {
                effectivePatientId = selfId;
            }
        }
        if (!effectivePatientId) {
            throw new BadRequestException(
                'Se requiere patientId para abrir una conversacion con el asistente del paciente.',
            );
        }

        const ctx = await this.contextLoader.loadPatientContext({
            patientId: effectivePatientId,
        });

        const ownerId = this.userId(req);
        const payload = {
            ...dto,
            ownerId,
            patientId: effectivePatientId,
            chatKind: 'PATIENT_ASSISTANT' as const,
            patientName: ctx.patientName,
            patientContext: ctx.patientContext,
            upcomingAppointments: ctx.upcomingAppointments,
            diseaseRecommendations: ctx.diseaseRecommendations,
        };
        return this.forwardToChatMs('chat.send', payload);
    }

    // ── Clinical-assistant ─────────────────────────────────────────────────

    @Roles('ADMIN', 'DOCTOR')
    @Post('doctor/messages')
    async sendDoctorMessage(@Body() dto: SendMessageDto, @Req() req: Request) {
        if (!dto.patientId) {
            throw new BadRequestException(
                'Se requiere patientId para abrir una conversacion con el asistente clinico.',
            );
        }
        const u = (req as any).user as AuthUser;
        const ctx = await this.contextLoader.loadClinicalContext({
            patientId: dto.patientId,
            doctorName: u?.userName,
        });

        const ownerId = this.userId(req);
        const payload = {
            ...dto,
            ownerId,
            chatKind: 'CLINICAL_ASSISTANT' as const,
            patientSummary: ctx.patientSummary,
            patientContext: ctx.patientContext,
            doctorName: u?.userName,
        };
        return this.forwardToChatMs('chat.send', payload);
    }

    // ── Conversation list / get / delete (shared) ──────────────────────────

    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get('conversations')
    listConversations(
        @Query('ownerId') ownerId: string | undefined,
        @Req() req: Request,
    ) {
        const effective = this.userId(req);
        return this.forwardToChatMs('chat.conversations.list', { ownerId: effective });
    }

    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get('conversations/:id')
    getConversation(@Param('id') id: string, @Req() req: Request) {
        return this.forwardToChatMs('chat.conversation.get', { id, ownerId: this.userId(req) });
    }

    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Delete('conversations/:id')
    deleteConversation(@Param('id') id: string, @Req() req: Request) {
        return this.forwardToChatMs('chat.conversation.delete', { id, ownerId: this.userId(req) });
    }

    @Roles('ADMIN', 'DOCTOR')
    @Get('health')
    health() {
        return this.forwardToChatMs('chat.health', {});
    }
}
