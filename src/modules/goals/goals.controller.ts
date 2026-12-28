import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';
import { GoalsService } from './goals.service.js';
import {
  type CreateGoalInput,
  createGoalSchema,
} from './schemas/create-goal.schema.js';
import {
  type JoinGoalInput,
  joinGoalSchema,
} from './schemas/join-goal.schema.js';
import {
  type UpdateGoalInput,
  updateGoalSchema,
} from './schemas/update-goal.schema.js';

/**
 * HTTP endpoints for managing savings goals ("vacas") and memberships.
 */
@UseGuards(JwtAuthGuard)
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: createGoalSchema }) body: CreateGoalInput,
  ) {
    return this.goalsService.create(req.user.sub, body);
  }

  @Post('join')
  join(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: joinGoalSchema }) body: JoinGoalInput,
  ) {
    return this.goalsService.joinByInviteCode(req.user.sub, body.inviteCode);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.goalsService.findAllByUser(req.user.sub);
  }

  @Get(':id/members')
  findMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.goalsService.findMembers(id, req.user.sub);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.goalsService.findOneForUser(id, req.user.sub);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body({ schema: updateGoalSchema }) body: UpdateGoalInput,
  ) {
    return this.goalsService.update(id, req.user.sub, body);
  }

  @Patch(':id/close')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.goalsService.close(id, req.user.sub);
  }
}
