import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsString, Max, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

const GRANULARITIES = ['day', 'week', 'month'];
const DIAGNOSIS_TYPES = ['CONFIRMED', 'PRESUMPTIVE', 'DIFFERENTIAL'];

/** Accepts `a,b` or repeated query params (`?x=a&x=b`) and validates them as a list. */
const toList = ({ value }: { value: unknown }) =>
    value === undefined || value === ''
        ? undefined
        : (Array.isArray(value) ? value : String(value).split(','))
            .map((v) => String(v).trim())
            .filter(Boolean);

/** Options shared by every analysis: how diseases are grouped and which diagnoses count as cases. */
export class EpidemiologyOptionsDto {
    @IsOptional()
    @IsIn(['code', 'category'])
    groupBy?: string;

    @IsOptional()
    @Transform(toList)
    @IsArray()
    @IsIn(DIAGNOSIS_TYPES, { each: true })
    diagnosisTypes?: string[];
}

export class EpidemiologyDateRangeDto extends EpidemiologyOptionsDto {
    @IsOptional()
    @IsDateString()
    startDate?: string;

    @IsOptional()
    @IsDateString()
    endDate?: string;
}

export class EpidemiologyHeatmapDto extends EpidemiologyDateRangeDto {
    @IsOptional()
    @IsString()
    diseaseKey?: string;
}

export class EpidemiologyIncidenceDto extends EpidemiologyDateRangeDto {
    @IsOptional()
    @IsIn(GRANULARITIES)
    granularity?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @IsPositive()
    topN?: number;
}

export class EpidemiologyTrendsDto extends EpidemiologyDateRangeDto {
    @IsOptional()
    @Transform(toList)
    @IsArray()
    @IsString({ each: true })
    diseaseKeys?: string[];

    @IsOptional()
    @IsIn(GRANULARITIES)
    granularity?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @IsPositive()
    topN?: number;
}

export class EpidemiologyClustersDto extends EpidemiologyDateRangeDto {
    @IsString()
    diseaseKey!: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @IsPositive()
    epsKm?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2)
    minSamples?: number;
}

export class EpidemiologyForecastDto extends EpidemiologyOptionsDto {
    /** Omit to forecast all diagnoses together. */
    @IsOptional()
    @IsString()
    diseaseKey?: string;

    @IsOptional()
    @IsIn(GRANULARITIES)
    granularity?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(52)
    horizon?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.5)
    @Max(0.99)
    confidenceLevel?: number;
}

export class EpidemiologyAnomaliesDto extends EpidemiologyOptionsDto {
    @IsOptional()
    @IsIn(GRANULARITIES)
    granularity?: string;

    @IsOptional()
    @Transform(({ value }) => (value === undefined || value === '' ? undefined : value === 'true' || value === true))
    @IsBoolean()
    includeChronic?: boolean;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @IsPositive()
    epsKm?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2)
    minSamples?: number;
}

export class EpidemiologyDataQualityDto extends EpidemiologyOptionsDto {
    @IsOptional()
    @IsIn(GRANULARITIES)
    granularity?: string;
}
