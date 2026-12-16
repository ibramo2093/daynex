import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CompleteStudySessionDto,
  CreateStudyTaskDto,
  StartStudySessionDto,
} from './dto/study-sessions.dto';
import { StudySessionsService } from './study-sessions.service';

@ApiTags('Study Tasks & Sessions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class StudySessionsController {
  constructor(private readonly service: StudySessionsService) {}

  @Get('study-tasks')
  @ApiOperation({ summary: 'List study tasks owned by the user' })
  listTasks(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listTasks(user.id);
  }

  @Post('study-tasks')
  @ApiOperation({ summary: 'Create a study task with optional PDF page range validation' })
  createTask(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStudyTaskDto,
  ) {
    return this.service.createTask(user.id, dto);
  }

  @Post('study-sessions')
  @ApiOperation({ summary: 'Start a study session for an owned task' })
  startSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartStudySessionDto,
  ) {
    return this.service.startSession(user.id, dto);
  }

  @Patch('study-sessions/:id/complete')
  @ApiOperation({ summary: 'Complete, pause, or skip an active study session' })
  completeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteStudySessionDto,
  ) {
    return this.service.completeSession(user.id, id, dto);
  }
}
