import { z } from 'zod';

export const createGoalSchema = z.object({
  name: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.url('URL de imagen inválida').optional(),
  emoji: z.string().trim().min(1).max(16).optional(),
  targetAmount: z.coerce.number().positive('El monto objetivo debe ser mayor a 0'),
  currency: z.enum(['USD', 'COP', 'MX', 'EUR']).default('USD'),
  deadline: z.coerce
    .date()
    .refine((date) => date > new Date(), 'La fecha límite debe ser futura'),
  status: z.enum(['open', 'draft']).default('open'),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
