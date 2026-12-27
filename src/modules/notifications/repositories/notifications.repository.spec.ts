import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { NotificationsRepository } from './notifications.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const NOTIFICATION_ID = '33333333-3333-4333-8333-333333333333';

describe('NotificationsRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: NotificationsRepository;

  const sampleRow = {
    id: NOTIFICATION_ID,
    user_id: USER_ID,
    type: 'request' as const,
    message: 'Ana te envió una solicitud de amistad',
    is_read: false,
    created_at: new Date('2026-12-27T12:00:00Z'),
    updated_at: new Date('2026-12-27T12:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new NotificationsRepository(mockDataSource);
  });

  it('should check user existence using a parameterized query', async () => {
    mockQuery.mockResolvedValueOnce([{ id: USER_ID }]);
    expect(await repository.userExists(USER_ID)).toBe(true);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('WHERE "id" = $1'),
      [USER_ID],
    );

    mockQuery.mockResolvedValueOnce([]);
    expect(await repository.userExists(USER_ID)).toBe(false);
  });

  it('should insert notification with parameterized values and map RETURNING tuple', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const created = await repository.create({
      userId: USER_ID,
      type: 'request',
      message: sampleRow.message,
    });

    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('VALUES ($1, $2, $3)');
    expect(sql).not.toContain(sampleRow.message);
    expect(params).toEqual([USER_ID, 'request', sampleRow.message]);
    expect(created).toEqual({
      id: NOTIFICATION_ID,
      userId: USER_ID,
      type: 'request',
      message: sampleRow.message,
      isRead: false,
      createdAt: sampleRow.created_at,
      updatedAt: sampleRow.updated_at,
    });
  });

  it('should list notifications for a user ordered by created_at DESC using parameterized query', async () => {
    mockQuery.mockResolvedValue([sampleRow]);

    const results = await repository.findAllByUserId(USER_ID);

    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('WHERE "user_id" = $1');
    expect(sql).toContain('ORDER BY "created_at" DESC');
    expect(params).toEqual([USER_ID]);
    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe(NOTIFICATION_ID);
  });

  it('should mark notification as read scoped by id and user_id using parameterized query', async () => {
    mockQuery.mockResolvedValue([[{ ...sampleRow, is_read: true }], 1]);

    const updated = await repository.markAsRead(NOTIFICATION_ID, USER_ID);

    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('WHERE "id" = $1 AND "user_id" = $2');
    expect(params).toEqual([NOTIFICATION_ID, USER_ID]);
    expect(updated?.isRead).toBe(true);
  });

  it('should return null when markAsRead matches no row', async () => {
    mockQuery.mockResolvedValue([[], 0]);

    const updated = await repository.markAsRead(NOTIFICATION_ID, USER_ID);

    expect(updated).toBeNull();
  });
});
