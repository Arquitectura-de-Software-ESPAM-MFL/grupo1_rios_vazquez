import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { MonthlyGoalsReportDto } from '../dto/monthly-goals-report.dto.js';
import type { TopContributorReportDto } from '../dto/top-contributor-report.dto.js';

interface MonthlyGoalsRow {
  total_goals: string | number;
}

interface TopContributorRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  total_amount: string | number;
}

/**
 * Data access layer for aggregate reporting queries on PostgreSQL.
 */
@Injectable()
export class ReportsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getMonthlyGoals(): Promise<MonthlyGoalsReportDto> {
    const rows = await this.dataSource.query<MonthlyGoalsRow[]>(
      `
      SELECT COUNT(*) AS "total_goals"
      FROM "goals"
      WHERE "created_at" >= DATE_TRUNC('month', CURRENT_TIMESTAMP)
        AND "created_at" < DATE_TRUNC('month', CURRENT_TIMESTAMP) + INTERVAL '1 month';
      `,
    );

    return {
      totalGoals: Number(rows[0]?.total_goals ?? 0),
    };
  }

  async getTopContributor(): Promise<TopContributorReportDto | null> {
    const rows = await this.dataSource.query<TopContributorRow[]>(
      `
      SELECT
        u."id",
        u."first_name",
        u."last_name",
        u."email",
        SUM(c."amount") AS "total_amount"
      FROM "contributions" c
      INNER JOIN "users" u ON u."id" = c."user_id"
      WHERE c."status" = 'approved'
      GROUP BY u."id", u."first_name", u."last_name", u."email"
      ORDER BY "total_amount" DESC, u."id" ASC
      LIMIT 1;
      `,
    );

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      user: {
        id: row.id,
        firstName: row.first_name,
        lastName: row.last_name,
        email: row.email,
      },
      totalAmount: Number(row.total_amount),
    };
  }
}
