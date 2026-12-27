import { z } from 'zod';

/**
 * Zod schema for validating payloads sent to `PATCH /api/admin/users/:id/block`.
 * Strictly rejects unknown or extra properties.
 */
export const blockUserSchema = z.strictObject({
  isBlocked: z.boolean({ error: 'isBlocked must be a boolean' }),
});

export type BlockUserInput = z.infer<typeof blockUserSchema>;
