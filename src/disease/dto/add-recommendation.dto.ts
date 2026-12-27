import { IsString, MinLength } from 'class-validator';

export class AddRecommendationDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsString()
  @MinLength(5)
  body: string;
}
