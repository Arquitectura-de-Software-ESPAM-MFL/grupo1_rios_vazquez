import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { ContributionsService } from './contributions.service.js';
import type { ContributionsRepository } from './repositories/contributions.repository.js';

describe('ContributionsService', () => {
  const mockRepository = {
    findGoalSummary: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findByGoalId: vi.fn(),
    updateStatus: vi.fn(),
  };

  let service: ContributionsService;

  const openGoal = {
    id: 'goal-1',
    userId: 'owner-1',
    targetAmount: 100,
    status: 'open' as const,
  };

  const pendingContribution = {
    id: 'contrib-1',
    goalId: 'goal-1',
    userId: 'friend-1',
    amount: 40,
    paymentMethod: 'transfer' as const,
    status: 'pending' as const,
    createdAt: new Date('2026-12-27T00:00:00Z'),
    updatedAt: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ContributionsService(
      mockRepository as unknown as ContributionsRepository,
    );
  });

  it('should reject contributions to non-existent or closed goals', async () => {
    mockRepository.findGoalSummary.mockResolvedValue(null);
    await expect(
      service.create('friend-1', {
        goalId: 'goal-1',
        amount: 20,
        paymentMethod: 'cash',
      }),
    ).rejects.toThrow(NotFoundException);

    mockRepository.findGoalSummary.mockResolvedValue({
      ...openGoal,
      status: 'closed',
    });
    await expect(
      service.create('friend-1', {
        goalId: 'goal-1',
        amount: 20,
        paymentMethod: 'cash',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should compute approvedTotal and remainingAmount in listByGoal', async () => {
    mockRepository.findGoalSummary.mockResolvedValue(openGoal);
    mockRepository.findByGoalId.mockResolvedValue([
      { ...pendingContribution, status: 'approved', amount: 40 },
      { ...pendingContribution, id: 'contrib-2', status: 'pending', amount: 30 },
    ]);

    const summary = await service.listByGoal('goal-1');

    expect(summary.approvedTotal).toBe(40);
    expect(summary.remainingAmount).toBe(60);
    expect(summary.contributions).toHaveLength(2);
  });

  it('should allow only the goal creator to approve or reject', async () => {
    mockRepository.findById.mockResolvedValue(pendingContribution);
    mockRepository.findGoalSummary.mockResolvedValue(openGoal);

    await expect(service.approve('contrib-1', 'other-user')).rejects.toThrow(
      ForbiddenException,
    );

    mockRepository.updateStatus.mockResolvedValue({
      ...pendingContribution,
      status: 'approved',
    });

    const approved = await service.approve('contrib-1', 'owner-1');
    expect(approved.status).toBe('approved');
  });
});
