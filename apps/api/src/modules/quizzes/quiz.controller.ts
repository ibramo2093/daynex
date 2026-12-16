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
import { GenerateQuizDto, SubmitQuizAttemptDto } from './dto/quiz.dto';
import { QuizService } from './quiz.service';

@ApiTags('Quizzes & AI Study Lab')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('quizzes')
export class QuizController {
  constructor(private readonly service: QuizService) {}

  @Get()
  @ApiOperation({ summary: 'List quizzes owned by the user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listForUser(user.id);
  }

  @Get('weak-topics')
  @ApiOperation({ summary: 'List weak topics detected from quiz attempts' })
  weakTopics(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getWeakTopics(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get quiz questions and user attempts' })
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.getOwnedQuiz(user.id, id);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate a source-grounded quiz from a resource or topic' })
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateQuizDto,
  ) {
    return this.service.generateQuiz(user.id, dto);
  }

  @Post(':id/attempts')
  @ApiOperation({ summary: 'Submit quiz answers for objective scoring and weak-topic feedback' })
  submitAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitQuizAttemptDto,
  ) {
    return this.service.submitAttempt(user.id, id, dto);
  }
}
