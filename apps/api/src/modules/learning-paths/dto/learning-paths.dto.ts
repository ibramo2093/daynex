import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LearningPathStatus, TopicStatus } from '@prisma/client';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateLearningPathDto {
  @ApiProperty()
  @IsUUID()
  workspaceId!: string;

  @ApiProperty({ example: 'Kubernetes & Platform Engineering' })
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  targetDate?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priority?: number;
}

export class CreatePathStageDto {
  @ApiProperty({ example: 'Stage 1: Container Fundamentals' })
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  title!: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(0)
  orderIndex!: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  prerequisiteStageIds?: string[];

  @ApiPropertyOptional({ example: 'Deploy first multi-container app' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  milestoneLabel?: string;
}

export class CreateTopicDto {
  @ApiProperty({ example: 'Docker Networking & Volumes' })
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;

  @ApiPropertyOptional({ default: 45 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(360)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class UpdateTopicDto {
  @ApiPropertyOptional({ enum: TopicStatus })
  @IsOptional()
  @IsEnum(TopicStatus)
  status?: TopicStatus;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priority?: number;

  @ApiPropertyOptional({ enum: LearningPathStatus })
  @IsOptional()
  @IsEnum(LearningPathStatus)
  pathStatus?: LearningPathStatus;
}
