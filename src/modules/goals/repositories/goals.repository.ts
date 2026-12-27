import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Goal, GoalCurrency, GoalStatus } from '../entities/goal.entity.js';
import type { CreateGoalInput } from '../schemas/create-goal.schema.js';
import type { UpdateGoalInput } from '../schemas/update-goal.schema.js';

interface GoalRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  target_amount: string;
  currency: GoalCurrency;
  deadline: Date;
  status: GoalStatus;
  created_at: Date;
  updated_at: Date;
}

/**
 * Data access layer for the `goals` table in PostgreSQL.
 */
@Injectable()
export class GoalsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async create(userId: string, input: CreateGoalInput): Promise<Goal> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "goals" (
        "user_id",
        "name",
        "description",
        "image_url",
        "target_amount",
        "currency",
        "deadline",
        "status"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
      `,
      [
        userId,
        input.name,
        input.description ?? null,
        input.imageUrl ?? null,
        input.targetAmount,
        input.currency,
        input.deadline,
        input.status,
      ],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create goal');
    }
    return this.mapRow(row);
  }

  async findAllByUserId(userId: string): Promise<Goal[]> {
    const rows = await this.dataSource.query<GoalRow[]>(
      `SELECT * FROM "goals" WHERE "user_id" = $1 ORDER BY "created_at" DESC;`,
      [userId],
    );

    return rows.map((row) => this.mapRow(row));
  }

  async findById(id: string): Promise<Goal | null> {
    const rows = await this.dataSource.query<GoalRow[]>(
      `SELECT * FROM "goals" WHERE "id" = $1 LIMIT 1;`,
      [id],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async update(id: string, input: UpdateGoalInput): Promise<Goal | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;

    const columnMap: Array<[keyof UpdateGoalInput, string]> = [
      ['name', 'name'],
      ['description', 'description'],
      ['imageUrl', 'image_url'],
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

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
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

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
  }

  private extractFirstRow(result: unknown): GoalRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as GoalRow | undefined) ?? null;
    }
    return first as GoalRow;
  }

  private mapRow(row: GoalRow): Goal {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description,
      imageUrl: row.image_url,
      targetAmount: Number(row.target_amount),
      currency: row.currency,
      deadline: row.deadline,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
