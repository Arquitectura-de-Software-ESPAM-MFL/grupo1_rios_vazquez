import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { FriendsRepository } from './friends.repository.js';

describe('FriendsRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: FriendsRepository;

  const sampleRow = {
    id: 'friendship-1',
    sender_id: 'user-1',
    receiver_id: 'user-2',
    status: 'pending' as const,
    requested_at: new Date('2026-12-27T00:00:00Z'),
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new FriendsRepository(mockDataSource);
  });

  it('should map FriendshipRow from createRequest RETURNING * tuple', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const created = await repository.createRequest('user-1', 'user-2');

    expect(created).toMatchObject({
      id: 'friendship-1',
      senderId: 'user-1',
      receiverId: 'user-2',
      status: 'pending',
    });
  });

  it('should map FriendshipRow from updateStatus RETURNING * tuple', async () => {
    mockQuery.mockResolvedValue([[{ ...sampleRow, status: 'accepted' }], 1]);

    const updated = await repository.updateStatus('friendship-1', 'accepted');

    expect(updated).toMatchObject({
      id: 'friendship-1',
      status: 'accepted',
    });
  });
});
