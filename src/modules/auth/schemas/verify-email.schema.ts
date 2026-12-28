import { z } from 'zod';

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Token de verificación inválido'),
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
