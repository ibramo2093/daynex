import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CommitmentBlockDto {
  @ApiProperty({ example: '12:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @ApiProperty({ example: '13:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime!: string;
}

export class GeneratePlanDto {
  @ApiPropertyOptional({ example: '2026-12-16' })
  @IsOptional()
  @IsDateString()
  planDate?: string;

  @ApiPropertyOptional({ type: [CommitmentBlockDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CommitmentBlockDto)
  existingCommitments?: CommitmentBlockDto[];

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(720)
  overrideDailyMinutes?: number;
}
