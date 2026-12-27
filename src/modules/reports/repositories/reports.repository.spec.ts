import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { ReportsRepository } from './reports.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('ReportsRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: ReportsRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new ReportsRepository(mockDataSource);
  });

  it('should query monthly goals using start-of-month to next-month bounds and cast count to number', async () => {
    mockQuery.mockResolvedValue([{ total_goals: '7' }]);

    const result = await repository.getMonthlyGoals();

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [sql] = mockQuery.mock.calls[0] as [string];
    expect(sql).toContain('FROM "goals"');
    expect(sql).toContain(
      `"created_at" >= DATE_TRUNC('month', CURRENT_TIMESTAMP)`,
    );
    expect(sql).toContain(
      `"created_at" < DATE_TRUNC('month', CURRENT_TIMESTAMP) + INTERVAL '1 month'`,
    );
    expect(result).toEqual({ totalGoals: 7 });
  });

  it('should return 0 totalGoals when query returns no rows', async () => {
    mockQuery.mockResolvedValue([]);

    const result = await repository.getMonthlyGoals();

    expect(result).toEqual({ totalGoals: 0 });
  });

  it('should query top contributor filtering approved contributions, grouping, deterministic tie-break, and excluding sensitive columns', async () => {
    mockQuery.mockResolvedValue([
      {
        id: USER_ID,
        first_name: 'Ana',
        last_name: 'Ríos',
        email: 'ana@correo.com',
        total_amount: '1500.50',
      },
    ]);

    const result = await repository.getTopContributor();

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [sql] = mockQuery.mock.calls[0] as [string];
    expect(sql).toContain('FROM "contributions"');
    expect(sql).toContain('INNER JOIN "users"');
    expect(sql).toContain(`"status" = 'approved'`);
    expect(sql).toContain('GROUP BY u."id", u."first_name", u."last_name", u."email"');
    expect(sql).toContain('SUM(c."amount")');
    expect(sql).toContain('ORDER BY "total_amount" DESC, u."id" ASC');
    expect(sql).toContain('LIMIT 1');
    expect(sql).not.toContain('password_hash');
    expect(result).toEqual({
      user: {
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Ríos',
        email: 'ana@correo.com',
      },
      totalAmount: 1500.5,
    });
  });

  it('should return null when no approved contributions exist', async () => {
    mockQuery.mockResolvedValue([]);

    const result = await repository.getTopContributor();

    expect(result).toBeNull();
  });
});
