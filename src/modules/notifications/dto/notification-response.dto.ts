import type { NotificationType } from '../entities/notification.entity.js';

/**
 * Public response representation of a notification record.
 */
export class NotificationResponseDto {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}
