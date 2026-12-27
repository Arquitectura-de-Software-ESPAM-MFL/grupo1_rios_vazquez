import { BadRequestException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import { AdminService } from './admin.service.js';
import type { AdminRepository } from './repositories/admin.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

const samplePublicUser: UserResponseDto = {
  id: USER_ID,
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  photoUrl: null,
  role: 'user',
  emailVerified: true,
  isBlocked: true,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T01:00:00Z'),
};

describe('AdminService', () => {
  const mockRepository = {
    setUserBlocked: vi.fn(),
    getMetrics: vi.fn(),
  };

  let service: AdminService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AdminService(mockRepository as unknown as AdminRepository);
  });

  it('should block a user', async () => {
    mockRepository.setUserBlocked.mockResolvedValue(samplePublicUser);

    const result = await service.setUserBlocked(USER_ID, true);

    expect(mockRepository.setUserBlocked).toHaveBeenCalledWith(USER_ID, true);
    expect(result.isBlocked).toBe(true);
    expect('passwordHash' in result).toBe(false);
  });

  it('should unblock a user', async () => {
    const unblockedUser: UserResponseDto = {
      id: samplePublicUser.id,
      firstName: samplePublicUser.firstName,
      lastName: samplePublicUser.lastName,
      identificationNumber: samplePublicUser.identificationNumber,
      email: samplePublicUser.email,
      phone: samplePublicUser.phone,
      photoUrl: samplePublicUser.photoUrl,
      role: samplePublicUser.role,
      emailVerified: samplePublicUser.emailVerified,
      isBlocked: false,
      createdAt: samplePublicUser.createdAt,
      updatedAt: samplePublicUser.updatedAt,
    };
    mockRepository.setUserBlocked.mockResolvedValue(unblockedUser);

    const result = await service.setUserBlocked(USER_ID, false);

    expect(mockRepository.setUserBlocked).toHaveBeenCalledWith(USER_ID, false);
    expect(result.isBlocked).toBe(false);
  });

  it('should throw NotFoundException when user does not exist', async () => {
    mockRepository.setUserBlocked.mockResolvedValue(null);

    await expect(service.setUserBlocked(USER_ID, true)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should throw BadRequestException for invalid UUID format', async () => {
    await expect(service.setUserBlocked('not-a-uuid', true)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockRepository.setUserBlocked).not.toHaveBeenCalled();
  });

  it('should map PostgreSQL 22P02 error to BadRequestException', async () => {
    mockRepository.setUserBlocked.mockRejectedValue({
      driverError: { code: '22P02' },
    });

    await expect(service.setUserBlocked(USER_ID, true)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('should return platform metrics from repository', async () => {
    const expected = {
      totalUsers: 10,
      totalGoals: 4,
      totalFriendships: 6,
      totalContributions: 15,
    };
    mockRepository.getMetrics.mockResolvedValue(expected);

    const result = await service.getMetrics();

    expect(mockRepository.getMetrics).toHaveBeenCalledTimes(1);
    expect(result).toEqual(expected);
  });

  it('should propagate unexpected repository errors', async () => {
    mockRepository.getMetrics.mockRejectedValue(new Error('DB failure'));

    await expect(service.getMetrics()).rejects.toThrow('DB failure');
  });
});
