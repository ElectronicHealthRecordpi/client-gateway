import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { DiseaseController } from './disease.controller';

@Module({
  imports: [NatsModule],
  controllers: [DiseaseController],
})
export class DiseaseModule {}
