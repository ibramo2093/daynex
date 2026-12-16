import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateLearningPathDto,
  CreatePathStageDto,
  CreateTopicDto,
  UpdateTopicDto,
} from './dto/learning-paths.dto';
import { LearningPathsService } from './learning-paths.service';

@ApiTags('Learning Paths')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('learning-paths')
export class LearningPathsController {
  constructor(private readonly service: LearningPathsService) {}

  @Get()
  @ApiOperation({ summary: 'List all learning paths owned by the user' })
  @ApiQuery({ name: 'workspaceId', required: false })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('workspaceId') workspaceId?: string,
  ) {
    return this.service.listForUser(user.id, workspaceId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get learning path details with stages and topics' })
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.getOwned(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a learning path in an owned workspace' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateLearningPathDto,
  ) {
    return this.service.createPath(user.id, dto);
  }

  @Post(':id/stages')
  @ApiOperation({ summary: 'Add a stage to an owned learning path' })
  addStage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePathStageDto,
  ) {
    return this.service.addStage(user.id, id, dto);
  }

  @Post('stages/:stageId/topics')
  @ApiOperation({ summary: 'Add a topic to an owned path stage' })
  addTopic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Body() dto: CreateTopicDto,
  ) {
    return this.service.addTopic(user.id, stageId, dto);
  }

  @Patch('topics/:topicId')
  @ApiOperation({ summary: 'Update topic status or priority' })
  updateTopic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('topicId', ParseUUIDPipe) topicId: string,
    @Body() dto: UpdateTopicDto,
  ) {
    return this.service.updateTopic(user.id, topicId, dto);
  }
}
