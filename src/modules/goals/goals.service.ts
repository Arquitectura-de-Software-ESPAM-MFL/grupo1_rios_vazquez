import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  GoalMemberResponseDto,
  JoinGoalResponseDto,
} from './dto/goal-member-response.dto.js';
import type { GoalResponseDto } from './dto/goal-response.dto.js';
import type { GoalMember } from './entities/goal-member.entity.js';
import type { Goal } from './entities/goal.entity.js';
import { GoalsRepository } from './repositories/goals.repository.js';
import type { CreateGoalInput } from './schemas/create-goal.schema.js';
import type { UpdateGoalInput } from './schemas/update-goal.schema.js';

/**
 * Business logic layer for managing savings goals ("vacas") and memberships.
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
    const goal = await this.getAccessibleGoalOrThrow(id, userId);
    return this.toResponse(goal);
  }

  async joinByInviteCode(
    userId: string,
    inviteCode: string,
  ): Promise<JoinGoalResponseDto> {
    const goal = await this.goalsRepository.findByInviteCode(inviteCode);
    if (!goal) {
      throw new NotFoundException('Meta no encontrada para este código de invitación');
    }
    if (goal.status !== 'open') {
      throw new BadRequestException(
        `No puedes unirte a una meta con estado "${goal.status}"`,
      );
    }

    const alreadyMember =
      goal.userId === userId ||
      (await this.goalsRepository.isMember(goal.id, userId));
    if (alreadyMember) {
      throw new ConflictException('Ya eres miembro de esta meta');
    }

    const member = await this.goalsRepository.addMember(
      goal.id,
      userId,
      'member',
    );
    return {
      goal: this.toResponse(goal),
      member: this.toMemberResponse(member),
    };
  }

  async findMembers(
    goalId: string,
    userId: string,
  ): Promise<GoalMemberResponseDto[]> {
    await this.getAccessibleGoalOrThrow(goalId, userId);
    const members = await this.goalsRepository.findMembersByGoalId(goalId);
    return members.map((member) => this.toMemberResponse(member));
  }

  async update(
    id: string,
    userId: string,
    input: UpdateGoalInput,
  ): Promise<GoalResponseDto> {
    const existing = await this.getOwnedGoalOrThrow(id, userId);
    if (existing.status === 'closed' || existing.status === 'cancelled') {
      throw new BadRequestException(
        `No se puede editar una meta con estado "${existing.status}"`,
      );
    }

    const updated = await this.goalsRepository.update(id, input);
    if (!updated) {
      throw new NotFoundException('Meta no encontrada');
    }

    return this.toResponse(updated);
  }

  async close(id: string, userId: string): Promise<GoalResponseDto> {
    const existing = await this.getOwnedGoalOrThrow(id, userId);
    if (existing.status === 'closed') {
      throw new BadRequestException('La meta ya está cerrada');
    }
    if (existing.status === 'cancelled') {
      throw new BadRequestException('No se puede cerrar una meta cancelada');
    }

    const closed = await this.goalsRepository.updateStatus(id, 'closed');
    if (!closed) {
      throw new NotFoundException('Meta no encontrada');
    }

    return this.toResponse(closed);
  }

  private async getAccessibleGoalOrThrow(
    id: string,
    userId: string,
  ): Promise<Goal> {
    const goal = await this.goalsRepository.findById(id);
    if (!goal) {
      throw new NotFoundException('Meta no encontrada');
    }
    if (goal.userId === userId) {
      return goal;
    }

    const isMember = await this.goalsRepository.isMember(id, userId);
    if (!isMember) {
      throw new ForbiddenException('No tienes acceso a esta meta');
    }
    return goal;
  }

  private async getOwnedGoalOrThrow(id: string, userId: string): Promise<Goal> {
    const goal = await this.goalsRepository.findById(id);
    if (!goal) {
      throw new NotFoundException('Meta no encontrada');
    }
    if (goal.userId !== userId) {
      throw new ForbiddenException('No tienes acceso a esta meta');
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
      emoji: goal.emoji,
      targetAmount: goal.targetAmount,
      currency: goal.currency,
      deadline: goal.deadline,
      status: goal.status,
      inviteCode: goal.inviteCode,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    };
  }

  private toMemberResponse(member: GoalMember): GoalMemberResponseDto {
    return {
      id: member.id,
      goalId: member.goalId,
      userId: member.userId,
      role: member.role,
      joinedAt: member.joinedAt,
      ...(member.firstName !== undefined
        ? { firstName: member.firstName }
        : {}),
      ...(member.lastName !== undefined ? { lastName: member.lastName } : {}),
      ...(member.email !== undefined ? { email: member.email } : {}),
      ...(member.photoUrl !== undefined ? { photoUrl: member.photoUrl } : {}),
    };
  }
}
