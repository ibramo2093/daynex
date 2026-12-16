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
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DiscoveryService } from './discovery.service';
import {
  CourseDecisionDto,
  RefreshDiscoveryDto,
  SubmitCourseUrlDto,
} from './dto/discovery.dto';

@ApiTags('Course Discovery')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly service: DiscoveryService) {}

  @Get('recommendations')
  @ApiOperation({ summary: 'List course recommendations for the current user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listRecommendations(user.id);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Discover courses for a specialization from permitted open catalogs' })
  refresh(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RefreshDiscoveryDto,
  ) {
    return this.service.refreshForSpecialization(user.id, dto);
  }

  @Post('submit-url')
  @ApiOperation({ summary: 'Submit a user-provided course URL for approval tracking' })
  submitUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitCourseUrlDto,
  ) {
    return this.service.submitUserUrl(user.id, dto);
  }

  @Post('recommendations/:id/decision')
  @ApiOperation({ summary: 'Approve, reject, save, or dismiss a course recommendation' })
  decide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CourseDecisionDto,
  ) {
    return this.service.decide(user.id, id, dto);
  }
}
