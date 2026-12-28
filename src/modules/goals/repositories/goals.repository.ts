import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  GoalMember,
  GoalMemberRole,
} from '../entities/goal-member.entity.js';
import type { Goal, GoalCurrency, GoalStatus } from '../entities/goal.entity.js';
import type { CreateGoalInput } from '../schemas/create-goal.schema.js';
import type { UpdateGoalInput } from '../schemas/update-goal.schema.js';

interface GoalRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  emoji: string | null;
  target_amount: string;
  currency: GoalCurrency;
  deadline: Date;
  status: GoalStatus;
  invite_code: string;
  created_at: Date;
  updated_at: Date;
}

interface GoalMemberRow {
  id: string;
  goal_id: string;
  user_id: string;
  role: GoalMemberRole;
  joined_at: Date;
  first_name?: string;
  last_name?: string;
  email?: string;
  photo_url?: string | null;
}

/**
 * Data access layer for the `goals` and `goal_members` tables in PostgreSQL.
 */
@Injectable()
export class GoalsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async create(userId: string, input: CreateGoalInput): Promise<Goal> {
    const inviteCode = this.generateInviteCode();

    const result = await this.dataSource.query<unknown>(
      `
      WITH inserted_goal AS (
        INSERT INTO "goals" (
          "user_id",
          "name",
          "description",
          "image_url",
          "emoji",
          "target_amount",
          "currency",
          "deadline",
          "status",
          "invite_code"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      ),
      inserted_owner AS (
        INSERT INTO "goal_members" ("goal_id", "user_id", "role")
        SELECT "id", $1, 'owner'::"goal_member_role"
        FROM inserted_goal
      )
      SELECT * FROM inserted_goal;
      `,
      [
        userId,
        input.name,
        input.description ?? null,
        input.imageUrl ?? null,
        input.emoji ?? null,
        input.targetAmount,
        input.currency,
        input.deadline,
        input.status,
        inviteCode,
      ],
    );

    const row = this.extractFirstRow<GoalRow>(result);
    if (!row) {
      throw new Error('Failed to create goal');
    }
    return this.mapGoalRow(row);
  }

  async findAllByUserId(userId: string): Promise<Goal[]> {
    const rows = await this.dataSource.query<GoalRow[]>(
      `
      SELECT g.*
      FROM "goals" g
      WHERE g."user_id" = $1
        OR EXISTS (
          SELECT 1
          FROM "goal_members" gm
          WHERE gm."goal_id" = g."id" AND gm."user_id" = $1
        )
      ORDER BY g."created_at" DESC;
      `,
      [userId],
    );

    return rows.map((row) => this.mapGoalRow(row));
  }

  async findById(id: string): Promise<Goal | null> {
    const rows = await this.dataSource.query<GoalRow[]>(
      `SELECT * FROM "goals" WHERE "id" = $1 LIMIT 1;`,
      [id],
    );
    const row = rows[0];
    return row ? this.mapGoalRow(row) : null;
  }

  async findByInviteCode(inviteCode: string): Promise<Goal | null> {
    const rows = await this.dataSource.query<GoalRow[]>(
      `SELECT * FROM "goals" WHERE "invite_code" = $1 LIMIT 1;`,
      [inviteCode.trim().toLowerCase()],
    );
    const row = rows[0];
    return row ? this.mapGoalRow(row) : null;
  }

  async isMember(goalId: string, userId: string): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `
      SELECT "id"
      FROM "goal_members"
      WHERE "goal_id" = $1 AND "user_id" = $2
      LIMIT 1;
      `,
      [goalId, userId],
    );
    return rows.length > 0;
  }

  async addMember(
    goalId: string,
    userId: string,
    role: GoalMemberRole = 'member',
  ): Promise<GoalMember> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "goal_members" ("goal_id", "user_id", "role")
      VALUES ($1, $2, $3::"goal_member_role")
      RETURNING *;
      `,
      [goalId, userId, role],
    );

    const row = this.extractFirstRow<GoalMemberRow>(result);
    if (!row) {
      throw new Error('Failed to add goal member');
    }
    return this.mapMemberRow(row);
  }

  async findMembersByGoalId(goalId: string): Promise<GoalMember[]> {
    const rows = await this.dataSource.query<GoalMemberRow[]>(
      `
      SELECT
        gm."id",
        gm."goal_id",
        gm."user_id",
        gm."role",
        gm."joined_at",
        u."first_name",
        u."last_name",
        u."email",
        u."photo_url"
      FROM "goal_members" gm
      INNER JOIN "users" u ON u."id" = gm."user_id"
      WHERE gm."goal_id" = $1
      ORDER BY (gm."role" = 'owner') DESC, gm."joined_at" ASC;
      `,
      [goalId],
    );

    return rows.map((row) => this.mapMemberRow(row));
  }

  async update(id: string, input: UpdateGoalInput): Promise<Goal | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;

    const columnMap: Array<[keyof UpdateGoalInput, string]> = [
      ['name', 'name'],
      ['description', 'description'],
      ['imageUrl', 'image_url'],
      ['emoji', 'emoji'],
      ['targetAmount', 'target_amount'],
      ['currency', 'currency'],
      ['deadline', 'deadline'],
      ['status', 'status'],
    ];

    for (const [key, column] of columnMap) {
      if (input[key] !== undefined) {
        fields.push(`"${column}" = $${index++}`);
        values.push(input[key]);
      }
    }

    fields.push(`"updated_at" = now()`);
    values.push(id);

    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "goals"
      SET ${fields.join(', ')}
      WHERE "id" = $${index}
      RETURNING *;
      `,
      values,
    );

    const row = this.extractFirstRow<GoalRow>(result);
    return row ? this.mapGoalRow(row) : null;
  }

  async updateStatus(id: string, status: GoalStatus): Promise<Goal | null> {
    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "goals"
      SET "status" = $1, "updated_at" = now()
      WHERE "id" = $2
      RETURNING *;
      `,
      [status, id],
    );

    const row = this.extractFirstRow<GoalRow>(result);
    return row ? this.mapGoalRow(row) : null;
  }

  private generateInviteCode(): string {
    return randomBytes(6).toString('hex');
  }

  private extractFirstRow<T>(result: unknown): T | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as T | undefined) ?? null;
    }
    return first as T;
  }

  private mapGoalRow(row: GoalRow): Goal {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description,
      imageUrl: row.image_url,
      emoji: row.emoji,
      targetAmount: Number(row.target_amount),
      currency: row.currency,
      deadline: row.deadline,
      status: row.status,
      inviteCode: row.invite_code,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapMemberRow(row: GoalMemberRow): GoalMember {
    return {
      id: row.id,
      goalId: row.goal_id,
      userId: row.user_id,
      role: row.role,
      joinedAt: row.joined_at,
      ...(row.first_name !== undefined ? { firstName: row.first_name } : {}),
      ...(row.last_name !== undefined ? { lastName: row.last_name } : {}),
      ...(row.email !== undefined ? { email: row.email } : {}),
      ...(row.photo_url !== undefined ? { photoUrl: row.photo_url } : {}),
    };
  }
}
