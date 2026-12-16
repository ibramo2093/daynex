import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ResourceType } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateResourceDto,
  GeneratePdfStudyTasksDto,
  UpdateVideoProgressDto,
} from './dto/resources.dto';
import { ResourcesService } from './resources.service';

@ApiTags('Resources')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('resources')
export class ResourcesController {
  constructor(private readonly service: ResourcesService) {}

  @Get()
  @ApiOperation({ summary: 'List owned resources (PDFs, videos, links, notes)' })
  @ApiQuery({ name: 'type', enum: ResourceType, required: false })
  @ApiQuery({ name: 'workspaceId', required: false })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('type') type?: ResourceType,
    @Query('workspaceId') workspaceId?: string,
  ) {
    return this.service.listForUser(user.id, type, workspaceId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a video, link, note, or metadata-only PDF resource' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateResourceDto,
  ) {
    return this.service.createResource(user.id, dto);
  }

  @Post('pdf/upload')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a PDF document and extract text + page count' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  uploadPdf(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile()
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
    @Body('workspaceId') workspaceId: string,
    @Body('title') title?: string,
  ) {
    if (!file) {
      throw new BadRequestException('PDF file is required');
    }
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }
    return this.service.uploadPdf(user.id, workspaceId, file, title);
  }

  @Post(':id/study-plan')
  @ApiOperation({ summary: 'Split a PDF into daily inclusive page-range study tasks' })
  generatePdfTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GeneratePdfStudyTasksDto,
  ) {
    return this.service.generatePdfStudyTasks(user.id, id, dto);
  }

  @Patch(':id/video-progress')
  @ApiOperation({ summary: 'Record video viewing progress, timestamp note, or completion' })
  updateVideoProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVideoProgressDto,
  ) {
    return this.service.updateVideoProgress(user.id, id, dto);
  }
}
