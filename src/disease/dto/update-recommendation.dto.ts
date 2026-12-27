import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateRecommendationDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  body?: string;
}
