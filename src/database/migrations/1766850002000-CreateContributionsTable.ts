import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the `contributions` table and its supporting enum types.
 */
export class CreateContributionsTable1766850002000 implements MigrationInterface {
  public readonly name = 'CreateContributionsTable1766850002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "payment_method" AS ENUM ('transfer', 'cash', 'card');`,
    );
    await queryRunner.query(
      `CREATE TYPE "contribution_status" AS ENUM ('pending', 'approved', 'rejected');`,
    );
    await queryRunner.query(`
      CREATE TABLE "contributions" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "goal_id" UUID NOT NULL REFERENCES "goals"("id") ON DELETE CASCADE,
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "amount" NUMERIC(12, 2) NOT NULL CHECK ("amount" > 0),
        "payment_method" "payment_method" NOT NULL DEFAULT 'transfer',
        "status" "contribution_status" NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_contributions_goal_id" ON "contributions" ("goal_id");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_contributions_user_id" ON "contributions" ("user_id");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "contributions";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "contribution_status";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "payment_method";`);
  }
}
