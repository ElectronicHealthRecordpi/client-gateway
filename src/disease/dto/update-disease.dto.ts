import { IsArray, IsBoolean, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateDiseaseDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][0-9]{2}(\.[0-9A-Za-z]{0,4})?$/, {
    message: 'icd10Code must be a valid ICD-10/CIE-10 code (e.g. J06.9)',
  })
  @Transform(({ value }) => value?.trim().toUpperCase())
  icd10Code?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @Transform(({ value }) => value?.trim())
  name?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isChronic?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
