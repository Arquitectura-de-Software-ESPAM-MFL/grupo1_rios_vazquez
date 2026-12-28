import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds an optional `emoji` column to `goals` so pools can store a custom icon.
 */
export class AddEmojiToGoals1766850005000 implements MigrationInterface {
  public readonly name = 'AddEmojiToGoals1766850005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "goals" ADD COLUMN "emoji" VARCHAR(16);`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "goals" DROP COLUMN IF EXISTS "emoji";`);
  }
}
