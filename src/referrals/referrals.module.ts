import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { ReferralsController } from './referrals.controller';

@Module({
    imports: [NatsModule],
    controllers: [ReferralsController],
})
export class ReferralsModule { }
