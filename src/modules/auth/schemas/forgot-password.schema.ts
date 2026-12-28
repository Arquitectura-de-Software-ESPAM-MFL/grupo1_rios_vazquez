import { z } from 'zod';

export const forgotPasswordSchema = z.object({
  email: z.email('Invalid email address').transform((value) => value.trim().toLowerCase()),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
