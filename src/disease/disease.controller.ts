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
import {
  AddRecommendationDto,
  CreateDiseaseDto,
  FilterDiseaseDto,
  UpdateDiseaseDto,
  UpdateRecommendationDto,
} from './dto';

@UseGuards(AuthGuard, RoleGuard)
@Controller('diseases')
export class DiseaseController {
  constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

  // GET /api/diseases?page=1&limit=20&name=...&isChronic=...
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get()
  findAll(@Query() filter: FilterDiseaseDto) {
    return this.client.send({ cmd: 'disease.find.all' }, filter).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // GET /api/diseases/search?q=diabetes&limit=20
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('search')
  search(@Query('q') query: string, @Query('limit') limit?: string) {
    return this.client
      .send({ cmd: 'disease.search' }, { query: query ?? '', limit: limit ? parseInt(limit, 10) : 20 })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // GET /api/diseases/autocomplete?q=diab&limit=10
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('autocomplete')
  autocomplete(@Query('q') query: string, @Query('limit') limit?: string) {
    return this.client
      .send({ cmd: 'disease.autocomplete' }, { query: query ?? '', limit: limit ? parseInt(limit, 10) : 10 })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // GET /api/diseases/by-code/:code
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get('by-code/:code')
  findByCode(@Param('code') code: string) {
    return this.client
      .send({ cmd: 'disease.find.by.code' }, { icd10Code: code.trim().toUpperCase() })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // GET /api/diseases/:id
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'disease.find.one' }, { id }).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // POST /api/diseases
  @Roles('ADMIN')
  @Post()
  create(@Body() body: CreateDiseaseDto) {
    return this.client.send({ cmd: 'disease.create' }, body).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // POST /api/diseases/bulk
  @Roles('ADMIN')
  @Post('bulk')
  bulkImport(@Body() items: CreateDiseaseDto[]) {
    return this.client.send({ cmd: 'disease.bulk.import' }, { items }).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // PATCH /api/diseases/:id
  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateDiseaseDto,
  ) {
    return this.client.send({ cmd: 'disease.update' }, { id, ...body }).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // DELETE /api/diseases/:id
  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client.send({ cmd: 'disease.remove' }, { id }).pipe(
      catchError((err) => { throw new RpcException(err); }),
    );
  }

  // ─── recommendations ──────────────────────────────────────────────────────

  // GET /api/diseases/:id/recommendations
  @Roles('ADMIN', 'DOCTOR', 'PATIENT')
  @Get(':id/recommendations')
  getRecommendations(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.client
      .send({ cmd: 'disease.recommendations.get' }, { diseaseId: id })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // POST /api/diseases/:id/recommendations
  @Roles('ADMIN', 'DOCTOR')
  @Post(':id/recommendations')
  addRecommendation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: AddRecommendationDto,
  ) {
    return this.client
      .send({ cmd: 'disease.recommendations.add' }, { diseaseId: id, ...body })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // PATCH /api/diseases/:id/recommendations/:recId
  @Roles('ADMIN', 'DOCTOR')
  @Patch(':id/recommendations/:recId')
  updateRecommendation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('recId', new ParseUUIDPipe({ version: '4' })) recId: string,
    @Body() body: UpdateRecommendationDto,
  ) {
    return this.client
      .send({ cmd: 'disease.recommendations.update' }, { diseaseId: id, id: recId, ...body })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }

  // DELETE /api/diseases/:id/recommendations/:recId
  @Roles('ADMIN', 'DOCTOR')
  @Delete(':id/recommendations/:recId')
  removeRecommendation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('recId', new ParseUUIDPipe({ version: '4' })) recId: string,
  ) {
    return this.client
      .send({ cmd: 'disease.recommendations.remove' }, { diseaseId: id, recommendationId: recId })
      .pipe(catchError((err) => { throw new RpcException(err); }));
  }
}
