import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError } from 'rxjs';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { NATS_SERVICE } from 'src/config/services';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { FilterMedicineDto } from './dto/filter-medicine.dto';

@UseGuards(AuthGuard, RoleGuard)
@Controller('medicine')
export class MedicineController {
  constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

  // GET /api/medicine?page=1&limit=20&name=...&attentionLevel=...&restricted=...&categoryId=...
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get()
  findAll(@Query() filter: FilterMedicineDto) {
    return this.client.send({ cmd: 'medicine.find.all' }, filter).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // GET /api/medicine/search?q=paracetamol
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('search')
  search(@Query('q') query: string) {
    return this.client.send({ cmd: 'medicine.search' }, { query }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // GET /api/medicine/by-code/:code
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('by-code/:code')
  findByCode(@Param('code') code: string) {
    return this.client
      .send({ cmd: 'medicine.find.by.code' }, { code: code.toUpperCase() })
      .pipe(
        catchError((err) => {
          throw new RpcException(err);
        }),
      );
  }

  // GET /api/medicine/by-level/:level
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('by-level/:level')
  findByLevel(@Param('level') attentionLevel: string) {
    return this.client
      .send(
        { cmd: 'medicine.find.by.level' },
        { attentionLevel: attentionLevel.toUpperCase() },
      )
      .pipe(
        catchError((err) => {
          throw new RpcException(err);
        }),
      );
  }

  // GET /api/medicine/:id
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'medicine.find.one' }, { id }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // POST /api/medicine
  @Roles('ADMIN')
  @Post()
  create(@Body() body: CreateMedicineDto) {
    return this.client.send({ cmd: 'medicine.create' }, body).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // POST /api/medicine/bulk
  @Roles('ADMIN')
  @Post('bulk')
  bulkCreate(@Body() items: CreateMedicineDto[]) {
    return this.client.send({ cmd: 'medicine.bulk.create' }, items).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // PATCH /api/medicine/:id
  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: Omit<UpdateMedicineDto, 'id'>,
  ) {
    return this.client.send({ cmd: 'medicine.update' }, { id, ...body }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // DELETE /api/medicine/:id
  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'medicine.remove' }, { id }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }
}
