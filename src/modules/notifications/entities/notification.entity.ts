export type NotificationType = 'request' | 'invitation' | 'confirmation';

/**
 * Domain entity representing a notification delivered to a user.
 */
export class Notification {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}
