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
    emoji: '✈️',
    target_amount: '200.00',
    currency: 'USD' as const,
    deadline: new Date('2027-02-01T00:00:00Z'),
    status: 'open' as const,
    invite_code: 'abc123def456',
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T00:00:00Z'),
  };

  const sampleMemberRow = {
    id: 'member-1',
    goal_id: 'goal-1',
    user_id: 'user-2',
    role: 'member' as const,
    joined_at: new Date('2026-12-28T00:00:00Z'),
    first_name: 'Ana',
    last_name: 'López',
    email: 'ana@correo.com',
    photo_url: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new GoalsRepository(mockDataSource);
  });

  it('should create a goal with a generated inviteCode and owner membership CTE', async () => {
    mockQuery.mockResolvedValue([sampleRow]);

    const created = await repository.create('user-1', {
      name: 'Viaje',
      emoji: '✈️',
      targetAmount: 500,
      currency: 'USD',
      deadline: new Date('2027-06-01T00:00:00Z'),
      status: 'open',
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('INSERT INTO "goal_members"');
    expect(sql).toContain("'owner'::\"goal_member_role\"");
    expect(params[4]).toBe('✈️');
    expect(typeof params[9]).toBe('string');
    expect((params[9] as string).length).toBe(12);
    expect(created.inviteCode).toBe('abc123def456');
    expect(created.emoji).toBe('✈️');
  });

  it('should find goals by user id including memberships', async () => {
    mockQuery.mockResolvedValue([sampleRow]);

    const goals = await repository.findAllByUserId('user-2');

    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('EXISTS');
    expect(sql).toContain('"goal_members"');
    expect(params).toEqual(['user-2']);
    expect(goals).toHaveLength(1);
    expect(goals[0]?.inviteCode).toBe('abc123def456');
  });

  it('should normalize inviteCode when searching by invite code', async () => {
    mockQuery.mockResolvedValue([sampleRow]);

    const goal = await repository.findByInviteCode('  ABC123DEF456 ');

    const [, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(params).toEqual(['abc123def456']);
    expect(goal?.id).toBe('goal-1');
  });

  it('should return false when user is not a member', async () => {
    mockQuery.mockResolvedValue([]);

    await expect(repository.isMember('goal-1', 'user-99')).resolves.toBe(false);
  });

  it('should return true when user is a member', async () => {
    mockQuery.mockResolvedValue([{ id: 'member-1' }]);

    await expect(repository.isMember('goal-1', 'user-2')).resolves.toBe(true);
  });

  it('should add a member and map the returned GoalMemberRow', async () => {
    mockQuery.mockResolvedValue([[sampleMemberRow], 1]);

    const member = await repository.addMember('goal-1', 'user-2', 'member');

    expect(member).toMatchObject({
      id: 'member-1',
      goalId: 'goal-1',
      userId: 'user-2',
      role: 'member',
    });
  });

  it('should list goal members with user profile fields', async () => {
    mockQuery.mockResolvedValue([sampleMemberRow]);

    const members = await repository.findMembersByGoalId('goal-1');

    expect(members).toEqual([
      {
        id: 'member-1',
        goalId: 'goal-1',
        userId: 'user-2',
        role: 'member',
        joinedAt: sampleMemberRow.joined_at,
        firstName: 'Ana',
        lastName: 'López',
        email: 'ana@correo.com',
        photoUrl: null,
      },
    ]);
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
      inviteCode: 'abc123def456',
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
