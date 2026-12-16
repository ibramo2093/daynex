import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ProposalDecisionDto {
  @ApiPropertyOptional({ example: 'Approved folder rename for OS lectures' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class DriveSyncDto {
  @ApiPropertyOptional({
    description: 'Explicitly use local development fixture indexing when OAuth is not configured (never presented as real Drive sync)',
    default: false,
  })
  @IsOptional()
  useDevFixture?: boolean;
}
