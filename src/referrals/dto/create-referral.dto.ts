import { Type, Transform } from 'class-transformer';
import {
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    MinLength,
    ValidateNested,
} from 'class-validator';

/** Slot of the derived appointment — same shape the normal booking flow uses. */
export class ReferralAppointmentDto {
    @IsUUID()
    @IsNotEmpty()
    scheduleId: string;

    @IsDateString()
    @IsNotEmpty()
    appointmentDate: string;

    @IsDateString()
    @IsNotEmpty()
    startTime: string;

    @IsDateString()
    @IsNotEmpty()
    endTime: string;

    @IsString()
    @IsOptional()
    notes?: string;
}

export class CreateReferralDto {
    @IsUUID()
    @IsNotEmpty()
    patientId: string;

    @IsUUID()
    @IsNotEmpty()
    specialistId: string;

    @IsUUID()
    @IsNotEmpty()
    specialtyId: string;

    @IsString()
    @IsNotEmpty()
    @MinLength(5)
    @MaxLength(500)
    @Transform(({ value }) => value?.trim())
    reason: string;

    @IsString()
    @IsOptional()
    @MaxLength(500)
    @Transform(({ value }) => value?.trim())
    presumptiveDiagnosis?: string;

    @ValidateNested()
    @Type(() => ReferralAppointmentDto)
    appointment: ReferralAppointmentDto;
}
