import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApprovalDecision } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DriveSyncDto, ProposalDecisionDto } from './dto/drive.dto';
import { DriveService } from './drive.service';

@ApiTags('Google Drive Intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class DriveController {
  constructor(private readonly service: DriveService) {}

  @Get('drive/status')
  @ApiOperation({ summary: 'Get Google Drive connection status and least-privilege scope info' })
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getStatus(user.id);
  }

  @Post('integrations/google-drive/connect')
  @ApiOperation({ summary: 'Start least-privilege Google Drive OAuth flow' })
  connect(@CurrentUser() user: AuthenticatedUser) {
    return this.service.startOAuthFlow(user.id);
  }

  @Post('integrations/google-drive/sync')
  @ApiOperation({ summary: 'Sync authorized Drive files (or explicit local dev fixture)' })
  sync(@CurrentUser() user: AuthenticatedUser, @Body() dto: DriveSyncDto) {
    return this.service.syncAuthorizedFiles(user.id, dto);
  }

  @Post('integrations/google-drive/disconnect')
  @ApiOperation({ summary: 'Disconnect Google Drive and clear stored refresh tokens' })
  disconnect(@CurrentUser() user: AuthenticatedUser) {
    return this.service.disconnect(user.id);
  }

  @Get('drive/files')
  @ApiOperation({ summary: 'List indexed Drive files with duplicate and classification metadata' })
  files(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listFiles(user.id);
  }

  @Get('drive/proposals')
  @ApiOperation({ summary: 'List pending and decided file organization proposals' })
  proposals(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listProposals(user.id);
  }

  @Post('drive/proposals/:id/approve')
  @ApiOperation({ summary: 'Explicitly approve a Drive organization proposal' })
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposalDecisionDto,
  ) {
    return this.service.decideProposal(user.id, id, ApprovalDecision.APPROVED, dto);
  }

  @Post('drive/proposals/:id/reject')
  @ApiOperation({ summary: 'Reject a Drive organization proposal' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposalDecisionDto,
  ) {
    return this.service.decideProposal(user.id, id, ApprovalDecision.REJECTED, dto);
  }
}
