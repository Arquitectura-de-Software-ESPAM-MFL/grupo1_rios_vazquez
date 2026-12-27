import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  Notification,
  NotificationType,
} from '../entities/notification.entity.js';
import type { CreateNotificationInput } from '../schemas/create-notification.schema.js';

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  message: string;
  is_read: boolean;
  created_at: Date;
  updated_at: Date;
}

const NOTIFICATION_COLUMNS = `
  "id",
  "user_id",
  "type",
  "message",
  "is_read",
  "created_at",
  "updated_at"
`;

/**
 * Data access layer for the `notifications` table in PostgreSQL.
 */
@Injectable()
export class NotificationsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async userExists(userId: string): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT "id" FROM "users" WHERE "id" = $1 LIMIT 1;`,
      [userId],
    );
    return rows.length > 0;
  }

  async create(input: CreateNotificationInput): Promise<Notification> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "notifications" ("user_id", "type", "message")
      VALUES ($1, $2, $3)
      RETURNING ${NOTIFICATION_COLUMNS};
      `,
      [input.userId, input.type, input.message],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create notification');
    }
    return this.mapRow(row);
  }

  async findAllByUserId(userId: string): Promise<Notification[]> {
    const rows = await this.dataSource.query<NotificationRow[]>(
      `
      SELECT ${NOTIFICATION_COLUMNS}
      FROM "notifications"
      WHERE "user_id" = $1
      ORDER BY "created_at" DESC;
      `,
      [userId],
    );

    return rows.map((row) => this.mapRow(row));
  }

  async markAsRead(id: string, userId: string): Promise<Notification | null> {
    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "notifications"
      SET "is_read" = true, "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = $1 AND "user_id" = $2
      RETURNING ${NOTIFICATION_COLUMNS};
      `,
      [id, userId],
    );

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
  }

  private extractFirstRow(result: unknown): NotificationRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as NotificationRow | undefined) ?? null;
    }
    return first as NotificationRow;
  }

  private mapRow(row: NotificationRow): Notification {
    return {
      id: row.id,
      userId: row.user_id,
      type: row.type,
      message: row.message,
      isRead: row.is_read,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
