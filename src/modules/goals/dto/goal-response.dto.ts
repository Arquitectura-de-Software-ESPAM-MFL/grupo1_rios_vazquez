import type { GoalCurrency, GoalStatus } from '../entities/goal.entity.js';

export class GoalResponseDto {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  emoji: string | null;
  targetAmount: number;
  currency: GoalCurrency;
  deadline: Date;
  status: GoalStatus;
  inviteCode: string;
  createdAt: Date;
  updatedAt: Date;
}