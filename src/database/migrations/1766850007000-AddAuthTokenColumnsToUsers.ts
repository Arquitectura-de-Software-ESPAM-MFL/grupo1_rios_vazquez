import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds email verification and password reset token columns to the `users` table.
 * Raw tokens are never stored; only SHA-256 hex hashes are persisted.
 */
export class AddAuthTokenColumnsToUsers1766850007000
  implements MigrationInterface
{
  public readonly name = 'AddAuthTokenColumnsToUsers1766850007000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "email_verification_token_hash" VARCHAR(64) UNIQUE,
        ADD COLUMN IF NOT EXISTS "email_verification_token_expires_at" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "password_reset_token_hash" VARCHAR(64) UNIQUE,
        ADD COLUMN IF NOT EXISTS "password_reset_token_expires_at" TIMESTAMPTZ;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP COLUMN IF EXISTS "password_reset_token_expires_at",
        DROP COLUMN IF EXISTS "password_reset_token_hash",
        DROP COLUMN IF EXISTS "email_verification_token_expires_at",
        DROP COLUMN IF EXISTS "email_verification_token_hash";
    `);
  }
}
