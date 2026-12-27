import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the `goals` table and its supporting enum types.
 */
export class CreateGoalsTable1766850000000 implements MigrationInterface {
  public readonly name = 'CreateGoalsTable1766850000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "goal_currency" AS ENUM ('USD', 'COP', 'MX', 'EUR');`,
    );
    await queryRunner.query(
      `CREATE TYPE "goal_status" AS ENUM ('open', 'draft', 'closed', 'cancelled');`,
    );
    await queryRunner.query(`
      CREATE TABLE "goals" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "name" VARCHAR(150) NOT NULL,
        "description" TEXT,
        "image_url" TEXT,
        "target_amount" NUMERIC(12, 2) NOT NULL CHECK ("target_amount" > 0),
        "currency" "goal_currency" NOT NULL DEFAULT 'USD',
        "deadline" TIMESTAMPTZ NOT NULL,
        "status" "goal_status" NOT NULL DEFAULT 'open',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_goals_user_id" ON "goals" ("user_id");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "goals";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "goal_status";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "goal_currency";`);
  }
}
