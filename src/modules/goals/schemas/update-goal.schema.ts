import { z } from 'zod';

export const updateGoalSchema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters').max(150).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    imageUrl: z.url('Invalid image URL').nullable().optional(),
    emoji: z.string().trim().min(1).max(16).nullable().optional(),
    targetAmount: z.coerce
      .number()
      .positive('Target amount must be greater than 0')
      .optional(),
    currency: z.enum(['USD', 'COP', 'MX', 'EUR']).optional(),
    deadline: z.coerce
      .date()
      .refine((date) => date > new Date(), 'Deadline must be in the future')
      .optional(),
    status: z.enum(['open', 'draft', 'closed', 'cancelled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
