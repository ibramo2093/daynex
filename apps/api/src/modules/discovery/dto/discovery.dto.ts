import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CourseRecommendationStatus } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RefreshDiscoveryDto {
  @ApiProperty({ example: 'DevOps' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  specialization!: string;
}

export class SubmitCourseUrlDto {
  @ApiProperty({ example: 'Designing Data-Intensive Applications Study Guide' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: 'Coursera' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  provider!: string;

  @ApiProperty({ example: 'https://www.coursera.org/learn/example-course' })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1000)
  url!: string;

  @ApiPropertyOptional({ example: 'Intermediate' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  prerequisites?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  estimatedWorkload?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  relevance?: string;
}

export class CourseDecisionDto {
  @ApiProperty({ enum: CourseRecommendationStatus })
  @IsEnum(CourseRecommendationStatus)
  decision!: CourseRecommendationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
