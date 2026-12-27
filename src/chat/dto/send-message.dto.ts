// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Chat — SendMessageDto (validated before NATS forwarding)
// ─────────────────────────────────────────────────────────────────────────────

import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SendMessageDto {
    @IsOptional()
    @IsString()
    conversationId?: string;

    @IsOptional()
    @IsIn(['PATIENT_ASSISTANT', 'CLINICAL_ASSISTANT'])
    chatKind?: 'PATIENT_ASSISTANT' | 'CLINICAL_ASSISTANT';

    @IsString()
    @MinLength(1)
    @MaxLength(8000)
    content: string;

    @IsOptional()
    @IsString()
    @MaxLength(32000)
    patientContext?: string;

    @IsOptional()
    @IsString()
    @MaxLength(600)
    patientSummary?: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    patientName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    doctorName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    specialty?: string;

    @IsOptional()
    @IsString()
    @MaxLength(8000)
    upcomingAppointments?: string;

    @IsOptional()
    @IsString()
    @MaxLength(8000)
    diseaseRecommendations?: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    title?: string;

    @IsOptional()
    @IsString()
    patientId?: string;

    @IsOptional()
    @IsString()
    ownerId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    source?: string;
}
