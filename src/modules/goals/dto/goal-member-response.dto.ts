import type { GoalMemberRole } from '../entities/goal-member.entity.js';
import type { GoalResponseDto } from './goal-response.dto.js';

export class GoalMemberResponseDto {
  id: string;
  goalId: string;
  userId: string;
  role: GoalMemberRole;
  joinedAt: Date;
  firstName?: string;
  lastName?: string;
  email?: string;
  photoUrl?: string | null;
}

export class JoinGoalResponseDto {
  goal: GoalResponseDto;
  member: GoalMemberResponseDto;
}
