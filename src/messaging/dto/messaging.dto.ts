import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export class MessagingSearchDto {
    @IsOptional()
    @IsString()
    @MaxLength(80)
    search?: string;
}

export class OpenConversationDto {
    @IsUUID()
    counterpartId!: string;
}

export class ListMessagesQueryDto {
    @IsOptional()
    @IsUUID()
    before?: string;

    @IsOptional()
    @IsUUID()
    after?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit?: number;
}

export class SendMessageDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(4000)
    body!: string;

    @IsString()
    @Matches(/^[A-Za-z0-9_-]{8,64}$/, { message: 'clientMessageId inválido' })
    clientMessageId!: string;
}
