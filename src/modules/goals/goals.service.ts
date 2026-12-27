import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { GoalResponseDto } from './dto/goal-response.dto.js';
import type { Goal } from './entities/goal.entity.js';
import { GoalsRepository } from './repositories/goals.repository.js';
import type { CreateGoalInput } from './schemas/create-goal.schema.js';
import type { UpdateGoalInput } from './schemas/update-goal.schema.js';

/**
 * Business logic layer for managing savings goals ("vacas").
 */
@Injectable()
export class GoalsService {
  constructor(private readonly goalsRepository: GoalsRepository) {}

  async create(userId: string, input: CreateGoalInput): Promise<GoalResponseDto> {
    const goal = await this.goalsRepository.create(userId, input);
    return this.toResponse(goal);
  }

  async findAllByUser(userId: string): Promise<GoalResponseDto[]> {
    const goals = await this.goalsRepository.findAllByUserId(userId);
    return goals.map((goal) => this.toResponse(goal));
  }

  async findOneForUser(id: string, userId: string): Promise<GoalResponseDto> {
    const goal = await this.getOwnedGoalOrThrow(id, userId);
    return this.toResponse(goal);
  }

  async update(
    id: string,
    userId: string,
    input: UpdateGoalInput,
  ): Promise<GoalResponseDto> {
    const existing = await this.getOwnedGoalOrThrow(id, userId);
    if (existing.status === 'closed' || existing.status === 'cancelled') {
      throw new BadRequestException(
        `Cannot edit a goal with status "${existing.status}"`,
      );
    }

    const updated = await this.goalsRepository.update(id, input);
    if (!updated) {
      throw new NotFoundException('Goal not found');
    }

    return this.toResponse(updated);
  }

  async close(id: string, userId: string): Promise<GoalResponseDto> {
    const existing = await this.getOwnedGoalOrThrow(id, userId);
    if (existing.status === 'closed') {
      throw new BadRequestException('Goal is already closed');
    }
    if (existing.status === 'cancelled') {
      throw new BadRequestException('Cannot close a cancelled goal');
    }

    const closed = await this.goalsRepository.updateStatus(id, 'closed');
    if (!closed) {
      throw new NotFoundException('Goal not found');
    }

    return this.toResponse(closed);
  }

  private async getOwnedGoalOrThrow(id: string, userId: string): Promise<Goal> {
    const goal = await this.goalsRepository.findById(id);
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }
    if (goal.userId !== userId) {
      throw new ForbiddenException('You do not have access to this goal');
    }
    return goal;
  }

  private toResponse(goal: Goal): GoalResponseDto {
    return {
      id: goal.id,
      userId: goal.userId,
      name: goal.name,
      description: goal.description,
      imageUrl: goal.imageUrl,
      targetAmount: goal.targetAmount,
      currency: goal.currency,
      deadline: goal.deadline,
      status: goal.status,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    };
  }
}
