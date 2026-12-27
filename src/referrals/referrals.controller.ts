import {
    Body,
    Controller,
    Get,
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
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { NATS_SERVICE } from 'src/config/services';
import { CreateReferralDto } from './dto/create-referral.dto';

@UseGuards(AuthGuard, RoleGuard)
@Controller('referrals')
export class ReferralsController {
    constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) { }

    // POST /api/referrals — a (general) doctor refers a patient to a specialist,
    // booking the derived appointment in the same call
    @Roles('DOCTOR')
    @Post()
    create(@Body() body: CreateReferralDto, @Req() req: Request) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'create-referral' }, { ...body, referringDoctorId: user.id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // PATCH /api/referrals/:id/confirm — destination specialist confirms
    @Roles('DOCTOR')
    @Patch(':id/confirm')
    confirm(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Req() req: Request) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'confirm-referral' }, { id, specialistId: user.id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // PATCH /api/referrals/:id/reject — destination specialist rejects (optional reason)
    @Roles('DOCTOR')
    @Patch(':id/reject')
    reject(
        @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
        @Body('reason') reason: string | undefined,
        @Req() req: Request,
    ) {
        const user = req['user'] as { id: string; role: string };
        return this.client
            .send({ cmd: 'reject-referral' }, { id, specialistId: user.id, reason })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/referrals/patient/:patientId — clinical history of referrals
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get('patient/:patientId')
    findByPatient(
        @Param('patientId', new ParseUUIDPipe({ version: '4' })) patientId: string,
        @Query('page') page?: string,
        @Query('limit') limit?: string,
    ) {
        return this.client
            .send(
                { cmd: 'find-referrals-by-patient' },
                { patientId, page: Number(page) || 1, limit: Number(limit) || 10 },
            )
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/referrals/specialist/:doctorId — referrals addressed to a specialist
    @Roles('ADMIN', 'DOCTOR')
    @Get('specialist/:doctorId')
    findBySpecialist(
        @Param('doctorId', new ParseUUIDPipe({ version: '4' })) doctorId: string,
        @Query('page') page?: string,
        @Query('limit') limit?: string,
    ) {
        return this.client
            .send(
                { cmd: 'find-referrals-by-specialist' },
                { specialistId: doctorId, page: Number(page) || 1, limit: Number(limit) || 10 },
            )
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/referrals/:id — detail incl. appointment + status audit log
    @Roles('ADMIN', 'DOCTOR', 'PATIENT')
    @Get(':id')
    findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
        return this.client
            .send({ cmd: 'find-one-referral' }, { id })
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }
}
