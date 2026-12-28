import { z } from 'zod';

/**
 * Zod schema for validating payloads sent to `POST /api/notifications`.
 * Strictly rejects unknown or server-controlled properties.
 */
export const createNotificationSchema = z.strictObject({
  userId: z.uuid('ID de usuario destinatario inválido'),
  type: z.enum(['request', 'invitation', 'confirmation']),
  message: z
    .string()
    .trim()
    .min(1, 'El mensaje es obligatorio')
    .max(1000, 'El mensaje debe tener como máximo 1000 caracteres'),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
