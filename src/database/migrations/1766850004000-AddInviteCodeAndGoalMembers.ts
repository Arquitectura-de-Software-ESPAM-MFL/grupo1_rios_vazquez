import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds a unique `invite_code` column to `goals` and creates the
 * `goal_members` table with backfill for existing goals and creators.
 */
export class AddInviteCodeAndGoalMembers1766850004000
  implements MigrationInterface
{
  public readonly name = 'AddInviteCodeAndGoalMembers1766850004000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "goals" ADD COLUMN "invite_code" VARCHAR(32);`,
    );
    await queryRunner.query(`
      UPDATE "goals"
      SET "invite_code" = substring(replace(gen_random_uuid()::text, '-', '') from 1 for 12)
      WHERE "invite_code" IS NULL;
    `);
    await queryRunner.query(
      `ALTER TABLE "goals" ALTER COLUMN "invite_code" SET NOT NULL;`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_goals_invite_code" ON "goals" ("invite_code");`,
    );

    await queryRunner.query(
      `CREATE TYPE "goal_member_role" AS ENUM ('owner', 'member');`,
    );
    await queryRunner.query(`
      CREATE TABLE "goal_members" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "goal_id" UUID NOT NULL REFERENCES "goals"("id") ON DELETE CASCADE,
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role" "goal_member_role" NOT NULL DEFAULT 'member',
        "joined_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "uq_goal_members_goal_user" UNIQUE ("goal_id", "user_id")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_goal_members_goal_id" ON "goal_members" ("goal_id");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_goal_members_user_id" ON "goal_members" ("user_id");`,
    );

    await queryRunner.query(`
      INSERT INTO "goal_members" ("goal_id", "user_id", "role")
      SELECT "id", "user_id", 'owner'::"goal_member_role"
      FROM "goals"
      ON CONFLICT ("goal_id", "user_id") DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "goal_members";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "goal_member_role";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_goals_invite_code";`);
    await queryRunner.query(
      `ALTER TABLE "goals" DROP COLUMN IF EXISTS "invite_code";`,
    );
  }
}
