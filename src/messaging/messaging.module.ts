import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { MessagingController } from './messaging.controller';

@Module({
    imports: [NatsModule],
    controllers: [MessagingController],
})
export class MessagingModule { }
