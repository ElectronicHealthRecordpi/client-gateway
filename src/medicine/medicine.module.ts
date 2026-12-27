import { Module } from '@nestjs/common';
import { NatsModule } from 'src/transports/nats.module';
import { MedicineController } from './medicine.controller';
import { CategoryController } from './category.controller';

@Module({
  imports: [NatsModule],
  controllers: [CategoryController, MedicineController],
})
export class MedicineModule {}
