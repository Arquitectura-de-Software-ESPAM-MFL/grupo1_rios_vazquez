import { z } from 'zod';

export const updateGoalSchema = z
  .object({
    name: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    imageUrl: z.url('URL de imagen inválida').nullable().optional(),
    emoji: z.string().trim().min(1).max(16).nullable().optional(),
    targetAmount: z.coerce
      .number()
      .positive('El monto objetivo debe ser mayor a 0')
      .optional(),
    currency: z.enum(['USD', 'COP', 'MX', 'EUR']).optional(),
    deadline: z.coerce
      .date()
      .refine((date) => date > new Date(), 'La fecha límite debe ser futura')
      .optional(),
    status: z.enum(['open', 'draft', 'closed', 'cancelled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Se debe proporcionar al menos un campo para actualizar',
  });

export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
