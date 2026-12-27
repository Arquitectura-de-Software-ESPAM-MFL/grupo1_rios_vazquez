import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { GoalsRepository } from './goals.repository.js';

describe('GoalsRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: GoalsRepository;

  const sampleRow = {
    id: 'goal-1',
    user_id: 'user-1',
    name: 'Regalo actualizado',
    description: null,
    image_url: null,
    target_amount: '200.00',
    currency: 'USD' as const,
    deadline: new Date('2027-02-01T00:00:00Z'),
    status: 'open' as const,
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new GoalsRepository(mockDataSource);
  });

  it('should map GoalRow returned from UPDATE ... RETURNING * tuple [rows, count]', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const updated = await repository.update('goal-1', {
      name: 'Regalo actualizado',
      targetAmount: 200,
    });

    expect(updated).toMatchObject({
      id: 'goal-1',
      userId: 'user-1',
      name: 'Regalo actualizado',
      targetAmount: 200,
      status: 'open',
    });
  });

  it('should map GoalRow returned from updateStatus tuple [rows, count]', async () => {
    mockQuery.mockResolvedValue([[{ ...sampleRow, status: 'closed' }], 1]);

    const closed = await repository.updateStatus('goal-1', 'closed');

    expect(closed).toMatchObject({
      id: 'goal-1',
      status: 'closed',
    });
  });
});
