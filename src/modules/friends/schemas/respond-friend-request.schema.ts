import { z } from 'zod';

export const respondFriendRequestSchema = z.object({
  status: z.enum(['accepted', 'rejected']),
});

export type RespondFriendRequestInput = z.infer<typeof respondFriendRequestSchema>;
