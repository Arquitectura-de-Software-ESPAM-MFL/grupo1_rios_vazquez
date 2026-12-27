import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { GoalStatus } from '../../goals/entities/goal.entity.js';
import type {
  Contribution,
  ContributionStatus,
  PaymentMethod,
} from '../entities/contribution.entity.js';
import type { CreateContributionInput } from '../schemas/create-contribution.schema.js';

interface ContributionRow {
  id: string;
  goal_id: string;
  user_id: string;
  amount: string;
  payment_method: PaymentMethod;
  status: ContributionStatus;
  created_at: Date;
  updated_at: Date;
}

export interface GoalSummaryRow {
  id: string;
  userId: string;
  targetAmount: number;
  status: GoalStatus;
}

/**
 * Data access layer for the `contributions` table in PostgreSQL.
 */
@Injectable()
export class ContributionsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findGoalSummary(goalId: string): Promise<GoalSummaryRow | null> {
    const rows = await this.dataSource.query<
      Array<{
        id: string;
        user_id: string;
        target_amount: string;
        status: GoalStatus;
      }>
    >(
      `SELECT "id", "user_id", "target_amount", "status" FROM "goals" WHERE "id" = $1 LIMIT 1;`,
      [goalId],
    );
    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      userId: row.user_id,
      targetAmount: Number(row.target_amount),
      status: row.status,
    };
  }

  async create(
    userId: string,
    input: CreateContributionInput,
  ): Promise<Contribution> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "contributions" (
        "goal_id",
        "user_id",
        "amount",
        "payment_method",
        "status"
      )
      VALUES ($1, $2, $3, $4, 'pending')
      RETURNING *;
      `,
      [input.goalId, userId, input.amount, input.paymentMethod],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create contribution');
    }
    return this.mapRow(row);
  }

  async findById(id: string): Promise<Contribution | null> {
    const rows = await this.dataSource.query<ContributionRow[]>(
      `SELECT * FROM "contributions" WHERE "id" = $1 LIMIT 1;`,
      [id],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async findByGoalId(goalId: string): Promise<Contribution[]> {
    const rows = await this.dataSource.query<ContributionRow[]>(
      `SELECT * FROM "contributions" WHERE "goal_id" = $1 ORDER BY "created_at" DESC;`,
      [goalId],
    );
    return rows.map((row) => this.mapRow(row));
  }

  async updateStatus(
    id: string,
    status: ContributionStatus,
  ): Promise<Contribution | null> {
    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "contributions"
      SET "status" = $1, "updated_at" = now()
      WHERE "id" = $2
      RETURNING *;
      `,
      [status, id],
    );

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
  }

  private extractFirstRow(result: unknown): ContributionRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as ContributionRow | undefined) ?? null;
    }
    return first as ContributionRow;
  }

  private mapRow(row: ContributionRow): Contribution {
    return {
      id: row.id,
      goalId: row.goal_id,
      userId: row.user_id,
      amount: Number(row.amount),
      paymentMethod: row.payment_method,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
