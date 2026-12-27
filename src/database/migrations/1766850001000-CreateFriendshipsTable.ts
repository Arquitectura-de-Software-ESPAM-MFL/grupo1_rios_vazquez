import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the `friendships` table and its supporting enum type.
 */
export class CreateFriendshipsTable1766850001000 implements MigrationInterface {
  public readonly name = 'CreateFriendshipsTable1766850001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "friendship_status" AS ENUM ('pending', 'accepted', 'rejected');`,
    );
    await queryRunner.query(`
      CREATE TABLE "friendships" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "sender_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "receiver_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "status" "friendship_status" NOT NULL DEFAULT 'pending',
        "requested_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "chk_friendships_distinct_users" CHECK ("sender_id" <> "receiver_id"),
        CONSTRAINT "uq_friendships_sender_receiver" UNIQUE ("sender_id", "receiver_id")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_friendships_sender_id" ON "friendships" ("sender_id");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_friendships_receiver_id" ON "friendships" ("receiver_id");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "friendships";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "friendship_status";`);
  }
}
