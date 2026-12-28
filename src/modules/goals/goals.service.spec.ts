import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { Goal } from './entities/goal.entity.js';
import { GoalsService } from './goals.service.js';
import type { GoalsRepository } from './repositories/goals.repository.js';

describe('GoalsService', () => {
  const mockRepository = {
    create: vi.fn(),
    findAllByUserId: vi.fn(),
    findById: vi.fn(),
    findByInviteCode: vi.fn(),
    isMember: vi.fn(),
    addMember: vi.fn(),
    findMembersByGoalId: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
  };

  let service: GoalsService;

  const baseGoal: Goal = {
    id: 'goal-1',
    userId: 'owner-1',
    name: 'Viaje a la playa',
    description: 'Vacaciones',
    imageUrl: null,
    emoji: null,
    targetAmount: 500,
    currency: 'USD',
    deadline: new Date('2027-06-01T00:00:00Z'),
    status: 'open',
    inviteCode: 'abc123def456',
    createdAt: new Date('2026-12-27T00:00:00Z'),
    updatedAt: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new GoalsService(mockRepository as unknown as GoalsRepository);
  });

  describe('findOneForUser', () => {
    it('should allow access to the owner without checking isMember', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);

      const result = await service.findOneForUser('goal-1', 'owner-1');

      expect(result.inviteCode).toBe('abc123def456');
      expect(mockRepository.isMember).not.toHaveBeenCalled();
    });

    it('should allow access to an existing member', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(true);

      const result = await service.findOneForUser('goal-1', 'member-1');

      expect(mockRepository.isMember).toHaveBeenCalledWith(
        'goal-1',
        'member-1',
      );
      expect(result.id).toBe('goal-1');
    });

    it('should reject an outsider with ForbiddenException', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(false);

      await expect(
        service.findOneForUser('goal-1', 'outsider-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('joinByInviteCode', () => {
    it('should add a new member when inviteCode is valid and goal is open', async () => {
      const joinedAt = new Date('2026-12-28T00:00:00Z');
      mockRepository.findByInviteCode.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(false);
      mockRepository.addMember.mockResolvedValue({
        id: 'gm-1',
        goalId: 'goal-1',
        userId: 'user-2',
        role: 'member',
        joinedAt,
      });

      const result = await service.joinByInviteCode('user-2', 'abc123def456');

      expect(mockRepository.addMember).toHaveBeenCalledWith(
        'goal-1',
        'user-2',
        'member',
      );
      expect(result).toEqual({
        goal: expect.objectContaining({
          id: 'goal-1',
          inviteCode: 'abc123def456',
        }),
        member: {
          id: 'gm-1',
          goalId: 'goal-1',
          userId: 'user-2',
          role: 'member',
          joinedAt,
        },
      });
    });

    it('should throw NotFoundException when inviteCode does not exist', async () => {
      mockRepository.findByInviteCode.mockResolvedValue(null);

      await expect(
        service.joinByInviteCode('user-2', 'missing-code'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when goal is not open', async () => {
      const closedGoal: Goal = Object.assign(new Goal(), baseGoal, {
        status: 'closed',
      });
      mockRepository.findByInviteCode.mockResolvedValue(closedGoal);

      await expect(
        service.joinByInviteCode('user-2', 'abc123def456'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if the owner tries to join', async () => {
      mockRepository.findByInviteCode.mockResolvedValue(baseGoal);

      await expect(
        service.joinByInviteCode('owner-1', 'abc123def456'),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if user is already a member', async () => {
      mockRepository.findByInviteCode.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(true);

      await expect(
        service.joinByInviteCode('user-2', 'abc123def456'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findMembers', () => {
    it('should return members for a user with access', async () => {
      const joinedAt = new Date('2026-12-28T00:00:00Z');
      mockRepository.findById.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(true);
      mockRepository.findMembersByGoalId.mockResolvedValue([
        {
          id: 'gm-1',
          goalId: 'goal-1',
          userId: 'owner-1',
          role: 'owner',
          joinedAt,
          firstName: 'Carlos',
          lastName: 'Pérez',
          email: 'carlos@correo.com',
          photoUrl: null,
        },
      ]);

      const members = await service.findMembers('goal-1', 'member-1');

      expect(members).toHaveLength(1);
      expect(members[0]).toMatchObject({
        role: 'owner',
        email: 'carlos@correo.com',
      });
    });

    it('should reject an outsider with ForbiddenException', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);
      mockRepository.isMember.mockResolvedValue(false);

      await expect(service.findMembers('goal-1', 'outsider-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('owner-only mutations', () => {
    it('should prevent a member from updating a goal', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);

      await expect(
        service.update('goal-1', 'member-1', { name: 'Hack' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should prevent a member from closing a goal', async () => {
      mockRepository.findById.mockResolvedValue(baseGoal);

      await expect(service.close('goal-1', 'member-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
