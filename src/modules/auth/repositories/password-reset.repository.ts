import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface PasswordResetTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

/**
 * Data access layer for the `password_reset_tokens` table.
 */
@Injectable()
export class PasswordResetRepository {
  constructor(private readonly dataSource: DataSource) {}

  async createToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<PasswordResetTokenRecord> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "password_reset_tokens" ("user_id", "token_hash", "expires_at")
      VALUES ($1, $2, $3)
      RETURNING *;
      `,
      [userId, tokenHash, expiresAt],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create password reset token');
    }
    return this.mapRow(row);
  }

  async findValidByHash(
    tokenHash: string,
  ): Promise<PasswordResetTokenRecord | null> {
    const rows = await this.dataSource.query<PasswordResetTokenRow[]>(
      `
      SELECT *
      FROM "password_reset_tokens"
      WHERE "token_hash" = $1
        AND "used_at" IS NULL
        AND "expires_at" > now()
      LIMIT 1;
      `,
      [tokenHash],
    );

    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async markUsed(id: string): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE "password_reset_tokens"
      SET "used_at" = now()
      WHERE "id" = $1;
      `,
      [id],
    );
  }

  private extractFirstRow(result: unknown): PasswordResetTokenRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as PasswordResetTokenRow | undefined) ?? null;
    }
    return first as PasswordResetTokenRow;
  }

  private mapRow(row: PasswordResetTokenRow): PasswordResetTokenRecord {
    return {
      id: row.id,
      userId: row.user_id,
      tokenHash: row.token_hash,
      expiresAt: row.expires_at,
      usedAt: row.used_at,
      createdAt: row.created_at,
    };
  }
}
