import { z } from 'zod';

export const resendVerificationSchema = z.object({
  email: z
    .email('Invalid email address')
    .transform((value) => value.trim().toLowerCase()),
});

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
