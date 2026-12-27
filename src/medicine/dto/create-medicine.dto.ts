import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export enum PharmaceuticalForm {
  TABLET = 'TABLET',
  COATED_TABLET = 'COATED_TABLET',
  CAPSULE = 'CAPSULE',
  SYRUP = 'SYRUP',
  SUSPENSION = 'SUSPENSION',
  SOLUTION = 'SOLUTION',
  INJECTABLE = 'INJECTABLE',
  AMPOULE = 'AMPOULE',
  CREAM = 'CREAM',
  OINTMENT = 'OINTMENT',
  GEL = 'GEL',
  EYE_DROPS = 'EYE_DROPS',
  DROPS = 'DROPS',
  INHALER = 'INHALER',
  SUPPOSITORY = 'SUPPOSITORY',
  OVULE = 'OVULE',
  TRANSDERMAL_PATCH = 'TRANSDERMAL_PATCH',
  POWDER = 'POWDER',
  GRANULE = 'GRANULE',
  SUBLINGUAL_TABLET = 'SUBLINGUAL_TABLET',
}

export enum AttentionLevel {
  PRIMARY = 'PRIMARY',
  SECONDARY = 'SECONDARY',
  TERTIARY = 'TERTIARY',
  ALL = 'ALL',
}

export class CreateMedicineDto {
  @Matches(/^[A-Z0-9]{1,10}$/, {
    message: 'code must be uppercase alphanumeric, max 10 chars',
  })
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  name: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  activeIngredient: string;

  @IsEnum(PharmaceuticalForm)
  pharmaceuticalForm: PharmaceuticalForm;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  routeOfAdministration: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  concentration: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  presentation?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Transform(({ value }) => value?.trim())
  atcCode: string;

  @IsOptional()
  @IsBoolean()
  restricted?: boolean;

  @IsOptional()
  @IsEnum(AttentionLevel)
  attentionLevel?: AttentionLevel;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsUUID('4')
  categoryId: string;
}
