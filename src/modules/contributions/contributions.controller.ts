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
import { ContributionsService } from './contributions.service.js';
import {
  type CreateContributionInput,
  createContributionSchema,
} from './schemas/create-contribution.schema.js';

/**
 * HTTP endpoints for managing goal contributions.
 */
@UseGuards(JwtAuthGuard)
@Controller('contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: createContributionSchema }) body: CreateContributionInput,
  ) {
    return this.contributionsService.create(req.user.sub, body);
  }

  @Get('goal/:goalId')
  listByGoal(@Param('goalId', ParseUUIDPipe) goalId: string) {
    return this.contributionsService.listByGoal(goalId);
  }

  @Patch(':id/approve')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contributionsService.approve(id, req.user.sub);
  }

  @Patch(':id/reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contributionsService.reject(id, req.user.sub);
  }
}
