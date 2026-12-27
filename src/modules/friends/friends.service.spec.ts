import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { FriendsService } from './friends.service.js';
import type { FriendsRepository } from './repositories/friends.repository.js';

describe('FriendsService', () => {
  const mockRepository = {
    userExists: vi.fn(),
    findBetweenUsers: vi.fn(),
    findById: vi.fn(),
    findAcceptedByUserId: vi.fn(),
    findPendingByUserId: vi.fn(),
    createRequest: vi.fn(),
    updateStatus: vi.fn(),
  };

  let service: FriendsService;

  const pendingFriendship = {
    id: 'friendship-1',
    senderId: 'user-1',
    receiverId: 'user-2',
    status: 'pending' as const,
    requestedAt: new Date('2026-12-27T00:00:00Z'),
    createdAt: new Date('2026-12-27T00:00:00Z'),
    updatedAt: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new FriendsService(mockRepository as unknown as FriendsRepository);
  });

  it('should reject sending a friend request to yourself', async () => {
    await expect(
      service.sendRequest('user-1', { receiverId: 'user-1' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject if receiver user does not exist', async () => {
    mockRepository.userExists.mockResolvedValue(false);

    await expect(
      service.sendRequest('user-1', { receiverId: 'user-2' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should reject duplicate pending friend requests', async () => {
    mockRepository.userExists.mockResolvedValue(true);
    mockRepository.findBetweenUsers.mockResolvedValue(pendingFriendship);

    await expect(
      service.sendRequest('user-1', { receiverId: 'user-2' }),
    ).rejects.toThrow(ConflictException);
  });

  it('should allow only the receiver to accept or reject a pending request', async () => {
    mockRepository.findById.mockResolvedValue(pendingFriendship);

    await expect(
      service.respondToRequest('friendship-1', 'user-1', { status: 'accepted' }),
    ).rejects.toThrow(ForbiddenException);

    mockRepository.updateStatus.mockResolvedValue({
      ...pendingFriendship,
      status: 'accepted',
    });

    const accepted = await service.respondToRequest('friendship-1', 'user-2', {
      status: 'accepted',
    });
    expect(accepted.status).toBe('accepted');
  });
});
