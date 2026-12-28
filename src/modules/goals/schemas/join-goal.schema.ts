import { z } from 'zod';

export const joinGoalSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(6, 'El código de invitación debe tener al menos 6 caracteres')
    .max(32, 'El código de invitación debe tener como máximo 32 caracteres')
    .transform((value) => value.toLowerCase()),
});

export type JoinGoalInput = z.infer<typeof joinGoalSchema>;
