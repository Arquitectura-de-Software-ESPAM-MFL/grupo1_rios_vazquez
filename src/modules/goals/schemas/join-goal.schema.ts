import { z } from 'zod';

export const joinGoalSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(6, 'Invite code must be at least 6 characters')
    .max(32, 'Invite code must be at most 32 characters')
    .transform((value) => value.toLowerCase()),
});

export type JoinGoalInput = z.infer<typeof joinGoalSchema>;
