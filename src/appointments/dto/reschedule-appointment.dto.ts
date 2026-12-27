import { IsDateString, IsNotEmpty, IsUUID } from 'class-validator';

export class RescheduleAppointmentDto {
    /** Schedule of the SAME doctor covering the new slot. */
    @IsUUID()
    @IsNotEmpty()
    scheduleId: string;

    /** ISO 8601 date for the new appointment day. Must be in the future. */
    @IsDateString()
    @IsNotEmpty()
    appointmentDate: string;

    /** ISO 8601 datetime for the new slot start. */
    @IsDateString()
    @IsNotEmpty()
    startTime: string;

    /** ISO 8601 datetime for the new slot end. */
    @IsDateString()
    @IsNotEmpty()
    endTime: string;
}
