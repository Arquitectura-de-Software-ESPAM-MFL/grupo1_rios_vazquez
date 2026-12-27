import { z } from 'zod';

export const createFriendRequestSchema = z.object({
  receiverId: z.uuid('Receiver ID must be a valid UUID'),
});

export type CreateFriendRequestInput = z.infer<typeof createFriendRequestSchema>;
