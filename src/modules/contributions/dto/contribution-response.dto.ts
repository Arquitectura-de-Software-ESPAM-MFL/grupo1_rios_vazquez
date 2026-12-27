import type {
  ContributionStatus,
  PaymentMethod,
} from '../entities/contribution.entity.js';

/**
 * Public response representation of a contribution record.
 */
export class ContributionResponseDto {
  id: string;
  goalId: string;
  userId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: ContributionStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Aggregated goal progress with its list of contributions.
 */
export class GoalContributionsSummaryDto {
  goalId: string;
  targetAmount: number;
  approvedTotal: number;
  remainingAmount: number;
  contributions: ContributionResponseDto[];
}
