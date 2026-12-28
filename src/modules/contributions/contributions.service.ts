import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ContributionResponseDto,
  GoalContributionsSummaryDto,
} from './dto/contribution-response.dto.js';
import type {
  Contribution,
  ContributionStatus,
} from './entities/contribution.entity.js';
import { ContributionsRepository } from './repositories/contributions.repository.js';
import type { CreateContributionInput } from './schemas/create-contribution.schema.js';

/**
 * Business logic layer for managing goal contributions and creator approvals.
 */
@Injectable()
export class ContributionsService {
  constructor(
    private readonly contributionsRepository: ContributionsRepository,
  ) {}

  async create(
    userId: string,
    input: CreateContributionInput,
  ): Promise<ContributionResponseDto> {
    const goal = await this.contributionsRepository.findGoalSummary(input.goalId);
    if (!goal) {
      throw new NotFoundException('Meta no encontrada');
    }
    if (goal.status !== 'open') {
      throw new BadRequestException(
        `No se puede aportar a una meta con estado "${goal.status}"`,
      );
    }

    const created = await this.contributionsRepository.create(userId, input);
    return this.toResponse(created);
  }

  async listByGoal(goalId: string): Promise<GoalContributionsSummaryDto> {
    const goal = await this.contributionsRepository.findGoalSummary(goalId);
    if (!goal) {
      throw new NotFoundException('Meta no encontrada');
    }

    const contributions =
      await this.contributionsRepository.findByGoalId(goalId);
    const approvedTotal = contributions
      .filter((item) => item.status === 'approved')
      .reduce((sum, item) => sum + item.amount, 0);

    return {
      goalId: goal.id,
      targetAmount: goal.targetAmount,
      approvedTotal,
      remainingAmount: Math.max(0, Number((goal.targetAmount - approvedTotal).toFixed(2))),
      contributions: contributions.map((item) => this.toResponse(item)),
    };
  }

  async approve(id: string, userId: string): Promise<ContributionResponseDto> {
    return this.reviewContribution(id, userId, 'approved');
  }

  async reject(id: string, userId: string): Promise<ContributionResponseDto> {
    return this.reviewContribution(id, userId, 'rejected');
  }

  private async reviewContribution(
    id: string,
    userId: string,
    nextStatus: Extract<ContributionStatus, 'approved' | 'rejected'>,
  ): Promise<ContributionResponseDto> {
    const existing = await this.contributionsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Aporte no encontrado');
    }
    if (existing.status !== 'pending') {
      throw new BadRequestException(
        `El aporte ya está en estado "${existing.status}"`,
      );
    }

    const goal = await this.contributionsRepository.findGoalSummary(
      existing.goalId,
    );
    if (!goal) {
      throw new NotFoundException('Meta no encontrada');
    }
    if (goal.userId !== userId) {
      throw new ForbiddenException(
        'Solo el creador de la meta puede revisar los aportes',
      );
    }

    const updated = await this.contributionsRepository.updateStatus(
      id,
      nextStatus,
    );
    if (!updated) {
      throw new NotFoundException('Aporte no encontrado');
    }
    return this.toResponse(updated);
  }

  private toResponse(contribution: Contribution): ContributionResponseDto {
    return {
      id: contribution.id,
      goalId: contribution.goalId,
      userId: contribution.userId,
      amount: contribution.amount,
      paymentMethod: contribution.paymentMethod,
      status: contribution.status,
      createdAt: contribution.createdAt,
      updatedAt: contribution.updatedAt,
    };
  }
}
