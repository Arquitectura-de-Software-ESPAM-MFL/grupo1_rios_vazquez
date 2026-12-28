import { z } from 'zod';

export const createGoalSchema = z.object({
  name: z.string().trim().min(3, 'Name must be at least 3 characters').max(150),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.url('Invalid image URL').optional(),
  emoji: z.string().trim().min(1).max(16).optional(),
  targetAmount: z.coerce.number().positive('Target amount must be greater than 0'),
  currency: z.enum(['USD', 'COP', 'MX', 'EUR']).default('USD'),
  deadline: z.coerce
    .date()
    .refine((date) => date > new Date(), 'Deadline must be in the future'),
  status: z.enum(['open', 'draft']).default('open'),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
