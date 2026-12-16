import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StudySessionOutcome } from '@prisma/client';
import {
  IsBoolean,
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

export class CreateStudyTaskDto {
  @ApiProperty({ example: 'Read OS Chapter 3: Processes (pp. 1-15)' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  topicId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  resourceId?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  startPage?: number;

  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @IsInt()
  @Min(1)
  endPage?: number;

  @ApiPropertyOptional({ default: 45 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(360)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isRevision?: boolean;
}

export class StartStudySessionDto {
  @ApiProperty()
  @IsUUID()
  taskId!: string;
}

export class CompleteStudySessionDto {
  @ApiProperty({ enum: StudySessionOutcome, default: StudySessionOutcome.COMPLETED })
  @IsEnum(StudySessionOutcome)
  outcome!: StudySessionOutcome;

  @ApiPropertyOptional({ example: 2700 })
  @IsOptional()
  @IsInt()
  @Min(0)
  durationSeconds?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  pagesCompleted?: number;
}
