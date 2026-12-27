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
  UseGuards,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError } from 'rxjs';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { NATS_SERVICE } from 'src/config/services';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@UseGuards(AuthGuard, RoleGuard)
@Controller('medicine/category')
export class CategoryController {
  constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

  // GET /api/medicine/category
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get()
  findAll() {
    return this.client.send({ cmd: 'medicine.category.find.all' }, {}).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // GET /api/medicine/category/:id
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'medicine.category.find.one' }, { id }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // POST /api/medicine/category
  @Roles('ADMIN')
  @Post()
  create(@Body() body: CreateCategoryDto) {
    return this.client.send({ cmd: 'medicine.category.create' }, body).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }

  // PATCH /api/medicine/category/:id
  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: Omit<UpdateCategoryDto, 'id'>,
  ) {
    return this.client
      .send({ cmd: 'medicine.category.update' }, { id, ...body })
      .pipe(
        catchError((err) => {
          throw new RpcException(err);
        }),
      );
  }

  // DELETE /api/medicine/category/:id
  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'medicine.category.remove' }, { id }).pipe(
      catchError((err) => {
        throw new RpcException(err);
      }),
    );
  }
}
