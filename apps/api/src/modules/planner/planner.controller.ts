import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GeneratePlanDto } from './dto/planner.dto';
import { PlannerService } from './planner.service';

@ApiTags('Planner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('plans')
export class PlannerController {
  constructor(private readonly plannerService: PlannerService) {}

  @Get('today')
  @ApiOperation({ summary: "Get today's confirmed or latest proposed daily plan" })
  getToday(@CurrentUser() user: AuthenticatedUser) {
    return this.plannerService.getToday(user.id);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate a deterministic constraint-aware daily plan proposal' })
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GeneratePlanDto,
  ) {
    return this.plannerService.generatePlan(user.id, dto);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirm a proposed daily plan' })
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.plannerService.confirmPlan(user.id, id);
  }

  @Delete(':id/items/:itemId')
  @ApiOperation({ summary: 'Remove an item from a daily plan before confirmation' })
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.plannerService.removePlanItem(user.id, id, itemId);
  }

  @Post('reschedule-missed')
  @ApiOperation({ summary: 'Mark overdue pending tasks as missed and propose a new schedule' })
  rescheduleMissed(@CurrentUser() user: AuthenticatedUser) {
    return this.plannerService.rescheduleMissed(user.id);
  }
}
