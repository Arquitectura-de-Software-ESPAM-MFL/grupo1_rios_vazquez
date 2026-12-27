export type PaymentMethod = 'transfer' | 'cash' | 'card';
export type ContributionStatus = 'pending' | 'approved' | 'rejected';

/**
 * Domain entity representing a monetary contribution to a savings goal.
 */
export class Contribution {
  id: string;
  goalId: string;
  userId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: ContributionStatus;
  createdAt: Date;
  updatedAt: Date;
}
