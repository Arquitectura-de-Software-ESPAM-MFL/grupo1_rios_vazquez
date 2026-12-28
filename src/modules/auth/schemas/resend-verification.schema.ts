import { z } from 'zod';

export const resendVerificationSchema = z.object({
  email: z
    .email('Correo electrónico inválido')
    .transform((value) => value.trim().toLowerCase()),
});

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
