import type { NotificationType } from '../entities/notification.entity.js';

/**
 * Input payload for creating a notification for a recipient user.
 */
export class CreateNotificationDto {
  userId: string;
  type: NotificationType;
  message: string;
}
