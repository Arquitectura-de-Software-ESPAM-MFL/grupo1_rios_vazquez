import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { ContributionsRepository } from './contributions.repository.js';

describe('ContributionsRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: ContributionsRepository;

  const sampleRow = {
    id: 'contrib-1',
    goal_id: 'goal-1',
    user_id: 'user-1',
    amount: '25.50',
    payment_method: 'transfer' as const,
    status: 'pending' as const,
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new ContributionsRepository(mockDataSource);
  });

  it('should map ContributionRow from create RETURNING * tuple', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const created = await repository.create('user-1', {
      goalId: 'goal-1',
      amount: 25.5,
      paymentMethod: 'transfer',
    });

    expect(created).toMatchObject({
      id: 'contrib-1',
      goalId: 'goal-1',
      userId: 'user-1',
      amount: 25.5,
      status: 'pending',
    });
  });

  it('should map ContributionRow from updateStatus RETURNING * tuple', async () => {
    mockQuery.mockResolvedValue([[{ ...sampleRow, status: 'approved' }], 1]);

    const approved = await repository.updateStatus('contrib-1', 'approved');

    expect(approved).toMatchObject({
      id: 'contrib-1',
      status: 'approved',
    });
  });
});
