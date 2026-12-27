import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { RealtimeEventsController } from './realtime-events.controller';
import { RealtimeGateway } from './realtime.gateway';

@Module({
    imports: [NatsModule],
    controllers: [RealtimeEventsController],
    providers: [RealtimeGateway],
    exports: [RealtimeGateway],
})
export class RealtimeModule { }
