import { z } from 'zod';

export const createFriendRequestSchema = z.object({
  receiverId: z.uuid('El ID del destinatario debe ser un UUID válido'),
});

export type CreateFriendRequestInput = z.infer<typeof createFriendRequestSchema>;
