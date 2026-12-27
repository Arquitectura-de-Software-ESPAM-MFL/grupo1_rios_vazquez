import { z } from 'zod';

export const createContributionSchema = z.object({
  goalId: z.uuid('Goal ID must be a valid UUID'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  paymentMethod: z.enum(['transfer', 'cash', 'card']).default('transfer'),
});

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
