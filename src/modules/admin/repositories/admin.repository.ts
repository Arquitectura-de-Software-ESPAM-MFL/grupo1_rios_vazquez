import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UserResponseDto } from '../../users/dto/user-response.dto.js';
import type { UserRole } from '../../users/entities/user.entity.js';
import type { AdminMetricsResponseDto } from '../dto/admin-metrics-response.dto.js';

interface PublicUserRow {
  id: string;
  first_name: string;
  last_name: string;
  identification_number: string | null;
  email: string;
  phone: string | null;
  photo_url: string | null;
  role: UserRole;
  email_verified: boolean;
  is_blocked: boolean;
  created_at: Date;
  updated_at: Date;
}

interface AdminMetricsRow {
  total_users: string | number;
  total_goals: string | number;
  total_friendships: string | number;
  total_contributions: string | number;
}

const PUBLIC_USER_COLUMNS = `
  "id",
  "first_name",
  "last_name",
  "identification_number",
  "email",
  "phone",
  "photo_url",
  "role",
  "email_verified",
  "is_blocked",
  "created_at",
  "updated_at"
`;

/**
 * Data access layer for administrative operations on PostgreSQL.
 */
@Injectable()
export class AdminRepository {
  constructor(private readonly dataSource: DataSource) {}

  async setUserBlocked(
    userId: string,
    isBlocked: boolean,
  ): Promise<UserResponseDto | null> {
    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "users"
      SET "is_blocked" = $1, "updated_at" = now()
      WHERE "id" = $2
      RETURNING ${PUBLIC_USER_COLUMNS};
      `,
      [isBlocked, userId],
    );

    const row = this.extractFirstRow<PublicUserRow>(result);
    return row ? this.mapPublicUserRow(row) : null;
  }

  async getMetrics(): Promise<AdminMetricsResponseDto> {
    const rows = await this.dataSource.query<AdminMetricsRow[]>(
      `
      SELECT
        (SELECT COUNT(*) FROM "users") AS "total_users",
        (SELECT COUNT(*) FROM "goals") AS "total_goals",
        (SELECT COUNT(*) FROM "friendships") AS "total_friendships",
        (SELECT COUNT(*) FROM "contributions") AS "total_contributions";
      `,
    );

    const row = rows[0];
    return {
      totalUsers: Number(row?.total_users ?? 0),
      totalGoals: Number(row?.total_goals ?? 0),
      totalFriendships: Number(row?.total_friendships ?? 0),
      totalContributions: Number(row?.total_contributions ?? 0),
    };
  }

  private extractFirstRow<T>(result: unknown): T | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as T | undefined) ?? null;
    }
    return first as T;
  }

  private mapPublicUserRow(row: PublicUserRow): UserResponseDto {
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      identificationNumber: row.identification_number,
      email: row.email,
      phone: row.phone,
      photoUrl: row.photo_url,
      role: row.role,
      emailVerified: row.email_verified,
      isBlocked: row.is_blocked,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
