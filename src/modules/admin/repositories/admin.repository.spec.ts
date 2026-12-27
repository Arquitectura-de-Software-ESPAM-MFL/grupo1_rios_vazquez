import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { AdminRepository } from './admin.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('AdminRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: AdminRepository;

  const sampleRow = {
    id: USER_ID,
    first_name: 'Ana',
    last_name: 'Ríos',
    identification_number: '1312345678',
    email: 'ana@correo.com',
    phone: '0991234567',
    photo_url: null,
    role: 'user' as const,
    email_verified: true,
    is_blocked: true,
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T01:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new AdminRepository(mockDataSource);
  });

  it('should update is_blocked with parameterized query and exclude password_hash', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const updated = await repository.setUserBlocked(USER_ID, true);

    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('SET "is_blocked" = $1');
    expect(sql).toContain('WHERE "id" = $2');
    expect(sql).not.toContain('password_hash');
    expect(params).toEqual([true, USER_ID]);
    expect(updated).toEqual({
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
      createdAt: sampleRow.created_at,
      updatedAt: sampleRow.updated_at,
    });
    expect(updated && 'passwordHash' in updated).toBe(false);
  });

  it('should return null when setUserBlocked affects no rows', async () => {
    mockQuery.mockResolvedValue([[], 0]);

    const result = await repository.setUserBlocked(USER_ID, false);

    expect(result).toBeNull();
  });

  it('should fetch all four aggregate metrics in a single query and cast strings to numbers', async () => {
    mockQuery.mockResolvedValue([
      {
        total_users: '12',
        total_goals: '5',
        total_friendships: '8',
        total_contributions: '23',
      },
    ]);

    const metrics = await repository.getMetrics();

    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(metrics).toEqual({
      totalUsers: 12,
      totalGoals: 5,
      totalFriendships: 8,
      totalContributions: 23,
    });
  });
});
