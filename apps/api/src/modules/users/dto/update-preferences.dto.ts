import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class StudyWindowDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime!: string;
}

export class TrackBalanceDto {
  @IsInt()
  @Min(0)
  @Max(100)
  programmingPercent!: number;

  @IsInt()
  @Min(0)
  @Max(100)
  institutePercent!: number;
}

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(720)
  dailyStudyMinutes?: number;

  @ApiPropertyOptional({ type: [StudyWindowDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StudyWindowDto)
  preferredWindows?: StudyWindowDto[];

  @ApiPropertyOptional({ type: TrackBalanceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TrackBalanceDto)
  trackBalance?: TrackBalanceDto;

  @ApiPropertyOptional({ example: 'UTC' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
