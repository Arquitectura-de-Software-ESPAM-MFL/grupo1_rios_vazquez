import { z } from 'zod';

/**
 * Zod schema for validating payloads sent to `POST /api/notifications`.
 * Strictly rejects unknown or server-controlled properties.
 */
export const createNotificationSchema = z.strictObject({
  userId: z.uuid('Invalid recipient user ID'),
  type: z.enum(['request', 'invitation', 'confirmation']),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(1000, 'Message must be at most 1000 characters'),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
