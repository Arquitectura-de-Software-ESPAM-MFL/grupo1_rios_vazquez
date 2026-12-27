import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  Friendship,
  FriendshipStatus,
} from '../entities/friendship.entity.js';

interface FriendshipRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: FriendshipStatus;
  requested_at: Date;
  created_at: Date;
  updated_at: Date;
}

/**
 * Data access layer for friendship records and requests in PostgreSQL.
 */
@Injectable()
export class FriendsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async userExists(userId: string): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT "id" FROM "users" WHERE "id" = $1 LIMIT 1;`,
      [userId],
    );
    return rows.length > 0;
  }

  async findBetweenUsers(
    userA: string,
    userB: string,
  ): Promise<Friendship | null> {
    const rows = await this.dataSource.query<FriendshipRow[]>(
      `
      SELECT * FROM "friendships"
      WHERE ("sender_id" = $1 AND "receiver_id" = $2)
         OR ("sender_id" = $2 AND "receiver_id" = $1)
      LIMIT 1;
      `,
      [userA, userB],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async findById(id: string): Promise<Friendship | null> {
    const rows = await this.dataSource.query<FriendshipRow[]>(
      `SELECT * FROM "friendships" WHERE "id" = $1 LIMIT 1;`,
      [id],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async findAcceptedByUserId(userId: string): Promise<Friendship[]> {
    const rows = await this.dataSource.query<FriendshipRow[]>(
      `
      SELECT * FROM "friendships"
      WHERE ("sender_id" = $1 OR "receiver_id" = $1)
        AND "status" = 'accepted'
      ORDER BY "updated_at" DESC;
      `,
      [userId],
    );
    return rows.map((row) => this.mapRow(row));
  }

  async findPendingByUserId(userId: string): Promise<Friendship[]> {
    const rows = await this.dataSource.query<FriendshipRow[]>(
      `
      SELECT * FROM "friendships"
      WHERE ("sender_id" = $1 OR "receiver_id" = $1)
        AND "status" = 'pending'
      ORDER BY "requested_at" DESC;
      `,
      [userId],
    );
    return rows.map((row) => this.mapRow(row));
  }

  async createRequest(senderId: string, receiverId: string): Promise<Friendship> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "friendships" ("sender_id", "receiver_id", "status")
      VALUES ($1, $2, 'pending')
      RETURNING *;
      `,
      [senderId, receiverId],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create friend request');
    }
    return this.mapRow(row);
  }

  async updateStatus(
    id: string,
    status: FriendshipStatus,
  ): Promise<Friendship | null> {
    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "friendships"
      SET "status" = $1, "updated_at" = now()
      WHERE "id" = $2
      RETURNING *;
      `,
      [status, id],
    );

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
  }

  private extractFirstRow(result: unknown): FriendshipRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as FriendshipRow | undefined) ?? null;
    }
    return first as FriendshipRow;
  }

  private mapRow(row: FriendshipRow): Friendship {
    return {
      id: row.id,
      senderId: row.sender_id,
      receiverId: row.receiver_id,
      status: row.status,
      requestedAt: row.requested_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
