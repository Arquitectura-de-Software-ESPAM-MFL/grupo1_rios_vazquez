export type GoalMemberRole = 'owner' | 'member';

/**
 * Membership record linking a user to a savings goal ("vaca").
 */
export class GoalMember {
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
