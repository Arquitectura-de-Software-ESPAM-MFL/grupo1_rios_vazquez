import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { NotificationResponseDto } from './dto/notification-response.dto.js';
import type { Notification } from './entities/notification.entity.js';
import { NotificationsRepository } from './repositories/notifications.repository.js';
import type { CreateNotificationInput } from './schemas/create-notification.schema.js';

const FOREIGN_KEY_VIOLATION_CODE = '23503';
const INVALID_TEXT_REPRESENTATION_CODE = '22P02';

function getPostgresErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }
  if (
    'driverError' in error &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    'code' in error.driverError &&
    typeof error.driverError.code === 'string'
  ) {
    return error.driverError.code;
  }
  return undefined;
}

/**
 * Business logic layer for managing user notifications.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  async create(
    senderId: string,
    input: CreateNotificationInput,
  ): Promise<NotificationResponseDto> {
    if (!senderId || senderId.trim().length === 0) {
      throw new BadRequestException('Se requiere el ID del remitente autenticado');
    }

    try {
      const recipientExists = await this.notificationsRepository.userExists(
        input.userId,
      );
      if (!recipientExists) {
        throw new NotFoundException('Usuario destinatario no encontrado');
      }

      const created = await this.notificationsRepository.create(input);
      return this.toResponse(created);
    } catch (error: unknown) {
      this.handleDatabaseError(error);
      throw error;
    }
  }

  async findAllForUser(userId: string): Promise<NotificationResponseDto[]> {
    try {
      const notifications =
        await this.notificationsRepository.findAllByUserId(userId);
      return notifications.map((notification) => this.toResponse(notification));
    } catch (error: unknown) {
      this.handleDatabaseError(error);
      throw error;
    }
  }

  async markAsRead(
    id: string,
    userId: string,
  ): Promise<NotificationResponseDto> {
    try {
      const updated = await this.notificationsRepository.markAsRead(id, userId);
      if (!updated) {
        throw new NotFoundException('Notificación no encontrada');
      }
      return this.toResponse(updated);
    } catch (error: unknown) {
      this.handleDatabaseError(error);
      throw error;
    }
  }

  private handleDatabaseError(error: unknown): void {
    const code = getPostgresErrorCode(error);
    if (code === FOREIGN_KEY_VIOLATION_CODE) {
      throw new NotFoundException('Usuario destinatario no encontrado');
    }
    if (code === INVALID_TEXT_REPRESENTATION_CODE) {
      throw new BadRequestException('Formato de identificador inválido');
    }
  }

  private toResponse(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      userId: notification.userId,
      type: notification.type,
      message: notification.message,
      isRead: notification.isRead,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
    };
  }
}
