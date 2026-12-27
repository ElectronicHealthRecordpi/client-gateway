import { Controller, Get, Query, Inject, UseGuards } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError } from 'rxjs';
import { NATS_SERVICE } from 'src/config/services';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RoleGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import {
    EpidemiologyAnomaliesDto,
    EpidemiologyClustersDto,
    EpidemiologyDataQualityDto,
    EpidemiologyDateRangeDto,
    EpidemiologyForecastDto,
    EpidemiologyHeatmapDto,
    EpidemiologyIncidenceDto,
    EpidemiologyTrendsDto,
} from './dto/epidemiology-query.dto';

@UseGuards(AuthGuard, RoleGuard)
@Roles('ADMIN', 'DOCTOR')
@Controller('epidemiology')
export class EpidemiologyController {
    constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) { }

    private send(cmd: string, query: object) {
        return this.client
            .send({ cmd }, query)
            .pipe(catchError((err) => { throw new RpcException(err); }));
    }

    // GET /api/epidemiology/summary
    @Get('summary')
    getSummary(@Query() query: EpidemiologyDateRangeDto) {
        return this.send('epidemiology.get-summary', query);
    }

    // GET /api/epidemiology/diseases — diseases present in the recorded diagnoses
    @Get('diseases')
    getDiseases(@Query() query: EpidemiologyDateRangeDto) {
        return this.send('epidemiology.get-diseases', query);
    }

    // GET /api/epidemiology/forecast
    @Get('forecast')
    getForecast(@Query() query: EpidemiologyForecastDto) {
        return this.send('epidemiology.get-forecast', query);
    }

    // GET /api/epidemiology/anomalies — statistical signals of unusual increases
    @Get('anomalies')
    detectAnomalies(@Query() query: EpidemiologyAnomaliesDto) {
        return this.send('epidemiology.detect-anomalies', query);
    }

    // GET /api/epidemiology/heatmap
    @Get('heatmap')
    getHeatmap(@Query() query: EpidemiologyHeatmapDto) {
        return this.send('epidemiology.get-heatmap', query);
    }

    // GET /api/epidemiology/incidence
    @Get('incidence')
    getIncidence(@Query() query: EpidemiologyIncidenceDto) {
        return this.send('epidemiology.get-incidence-stats', query);
    }

    // GET /api/epidemiology/trends
    @Get('trends')
    getTrends(@Query() query: EpidemiologyTrendsDto) {
        return this.send('epidemiology.get-trends', query);
    }

    // GET /api/epidemiology/clusters
    @Get('clusters')
    getClusters(@Query() query: EpidemiologyClustersDto) {
        return this.send('epidemiology.get-clusters', query);
    }

    // GET /api/epidemiology/data-quality
    @Get('data-quality')
    getDataQuality(@Query() query: EpidemiologyDataQualityDto) {
        return this.send('epidemiology.get-data-quality', query);
    }
}
