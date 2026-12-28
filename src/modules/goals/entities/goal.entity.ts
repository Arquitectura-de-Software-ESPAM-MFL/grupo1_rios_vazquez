export type GoalCurrency = 'USD' | 'COP' | 'MX' | 'EUR';
export type GoalStatus = 'open' | 'draft' | 'closed' | 'cancelled';

export class Goal {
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