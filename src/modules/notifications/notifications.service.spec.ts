import { BadRequestException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import type { Notification } from './entities/notification.entity.js';
import { NotificationsService } from './notifications.service.js';
import type { NotificationsRepository } from './repositories/notifications.repository.js';

const SENDER_ID = '11111111-1111-4111-8111-111111111111';
const RECIPIENT_ID = '22222222-2222-4222-8222-222222222222';
const NOTIFICATION_ID = '33333333-3333-4333-8333-333333333333';

const sampleNotification: Notification = {
  id: NOTIFICATION_ID,
  userId: RECIPIENT_ID,
  type: 'invitation',
  message: 'Te invitaron a una vaca',
  isRead: false,
  createdAt: new Date('2026-12-27T12:00:00Z'),
  updatedAt: new Date('2026-12-27T12:00:00Z'),
};

describe('NotificationsService', () => {
  const mockRepository = {
    userExists: vi.fn(),
    create: vi.fn(),
    findAllByUserId: vi.fn(),
    markAsRead: vi.fn(),
  };

  let service: NotificationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new NotificationsService(
      mockRepository as unknown as NotificationsRepository,
    );
  });

  it('should create a notification when recipient exists', async () => {
    mockRepository.userExists.mockResolvedValue(true);
    mockRepository.create.mockResolvedValue(sampleNotification);

    const result = await service.create(SENDER_ID, {
      userId: RECIPIENT_ID,
      type: 'invitation',
      message: 'Te invitaron a una vaca',
    });

    expect(mockRepository.userExists).toHaveBeenCalledWith(RECIPIENT_ID);
    expect(mockRepository.create).toHaveBeenCalledWith({
      userId: RECIPIENT_ID,
      type: 'invitation',
      message: 'Te invitaron a una vaca',
    });
    expect(result).toEqual(sampleNotification);
  });

  it('should throw BadRequestException if senderId is missing', async () => {
    await expect(
      service.create('   ', {
        userId: RECIPIENT_ID,
        type: 'request',
        message: 'Hola',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockRepository.create).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException if recipient user does not exist', async () => {
    mockRepository.userExists.mockResolvedValue(false);

    await expect(
      service.create(SENDER_ID, {
        userId: RECIPIENT_ID,
        type: 'request',
        message: 'Hola',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockRepository.create).not.toHaveBeenCalled();
  });

  it('should map PostgreSQL foreign key error (23503) to NotFoundException', async () => {
    mockRepository.userExists.mockResolvedValue(true);
    mockRepository.create.mockRejectedValue({
      driverError: { code: '23503' },
    });

    await expect(
      service.create(SENDER_ID, {
        userId: RECIPIENT_ID,
        type: 'confirmation',
        message: 'Pago confirmado',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should list notifications for the authenticated user', async () => {
    mockRepository.findAllByUserId.mockResolvedValue([sampleNotification]);

    const result = await service.findAllForUser(RECIPIENT_ID);

    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(RECIPIENT_ID);
    expect(result).toEqual([sampleNotification]);
  });

  it('should mark own notification as read', async () => {
    const readNotification: Notification = {
      id: sampleNotification.id,
      userId: sampleNotification.userId,
      type: sampleNotification.type,
      message: sampleNotification.message,
      isRead: true,
      createdAt: sampleNotification.createdAt,
      updatedAt: sampleNotification.updatedAt,
    };
    mockRepository.markAsRead.mockResolvedValue(readNotification);

    const result = await service.markAsRead(NOTIFICATION_ID, RECIPIENT_ID);

    expect(mockRepository.markAsRead).toHaveBeenCalledWith(
      NOTIFICATION_ID,
      RECIPIENT_ID,
    );
    expect(result.isRead).toBe(true);
  });

  it('should throw NotFoundException when notification does not exist or belongs to another user', async () => {
    mockRepository.markAsRead.mockResolvedValue(null);

    await expect(
      service.markAsRead(NOTIFICATION_ID, SENDER_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('should map invalid UUID database error (22P02) to BadRequestException', async () => {
    mockRepository.findAllByUserId.mockRejectedValue({ code: '22P02' });

    await expect(service.findAllForUser('bad-id')).rejects.toThrow(
      BadRequestException,
    );
  });
});
