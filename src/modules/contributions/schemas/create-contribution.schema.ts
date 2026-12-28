import { z } from 'zod';

export const createContributionSchema = z.object({
  goalId: z.uuid('El ID de la meta debe ser un UUID válido'),
  amount: z.coerce.number().positive('El monto debe ser mayor a 0'),
  paymentMethod: z.enum(['transfer', 'cash', 'card']).default('transfer'),
});

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
