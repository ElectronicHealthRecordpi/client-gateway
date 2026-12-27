import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { ChatController } from './chat.controller';
import { ChatContextLoader } from './chat.context-loader';

@Module({
    imports: [NatsModule],
    controllers: [ChatController],
    providers: [ChatContextLoader],
})
export class ChatModule {}
