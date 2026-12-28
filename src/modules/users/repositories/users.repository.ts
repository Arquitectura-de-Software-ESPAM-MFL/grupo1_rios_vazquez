import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { CreateUserDto } from '../dto/create-user.dto.js';
import type { UpdateUserDto } from '../dto/update-user.dto.js';
import type { AuthProvider, User, UserRole } from '../entities/user.entity.js';

/**
 * Persistence payload for creating a user row after password hashing.
 */
export type CreateUserData = Omit<CreateUserDto, 'password'> & {
  passwordHash: string | null;
};

/**
 * Persistence payload for updating allowed user fields after password hashing.
 */
export type UpdateUserData = Omit<
  UpdateUserDto,
  'password' | 'role' | 'authProvider' | 'emailVerified' | 'isBlocked'
> & {
  passwordHash?: string | null;
};

interface UserRow {
  id: string;
  first_name: string;
  last_name: string;
  identification_number: string | null;
  email: string;
  phone: string | null;
  password_hash: string | null;
  photo_url: string | null;
  role: UserRole;
  auth_provider: AuthProvider;
  email_verified: boolean;
  email_verification_token_hash: string | null;
  email_verification_token_expires_at: Date | null;
  password_reset_token_hash: string | null;
  password_reset_token_expires_at: Date | null;
  is_blocked: boolean;
  created_at: Date;
  updated_at: Date;
}

const USER_COLUMNS = `
  "id",
  "first_name",
  "last_name",
  "identification_number",
  "email",
  "phone",
  "password_hash",
  "photo_url",
  "role",
  "auth_provider",
  "email_verified",
  "email_verification_token_hash",
  "email_verification_token_expires_at",
  "password_reset_token_hash",
  "password_reset_token_expires_at",
  "is_blocked",
  "created_at",
  "updated_at"
`;

/**
 * Data access layer for the `users` table in PostgreSQL.
 */
@Injectable()
export class UsersRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.dataSource.query<UserRow[]>(
      `SELECT ${USER_COLUMNS} FROM "users" WHERE "email" = $1 LIMIT 1;`,
      [email],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async findById(id: string): Promise<User | null> {
    const rows = await this.dataSource.query<UserRow[]>(
      `SELECT ${USER_COLUMNS} FROM "users" WHERE "id" = $1 LIMIT 1;`,
      [id],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async create(data: CreateUserData): Promise<User> {
    const result = await this.dataSource.query<unknown>(
      `
      INSERT INTO "users" (
        "first_name",
        "last_name",
        "identification_number",
        "email",
        "phone",
        "password_hash",
        "photo_url",
        "role",
        "auth_provider"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING ${USER_COLUMNS};
      `,
      [
        data.firstName,
        data.lastName,
        data.identificationNumber ?? null,
        data.email,
        data.phone ?? null,
        data.passwordHash ?? null,
        data.photoUrl ?? null,
        data.role,
        data.authProvider,
      ],
    );

    const row = this.extractFirstRow(result);
    if (!row) {
      throw new Error('Failed to create user');
    }
    return this.mapRow(row);
  }

  async update(id: string, data: UpdateUserData): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;

    const columnMap: Array<[keyof UpdateUserData, string]> = [
      ['firstName', 'first_name'],
      ['lastName', 'last_name'],
      ['identificationNumber', 'identification_number'],
      ['email', 'email'],
      ['phone', 'phone'],
      ['passwordHash', 'password_hash'],
      ['photoUrl', 'photo_url'],
    ];

    for (const [key, column] of columnMap) {
      if (data[key] !== undefined) {
        fields.push(`"${column}" = $${index++}`);
        values.push(data[key]);
      }
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`"updated_at" = now()`);
    values.push(id);

    const result = await this.dataSource.query<unknown>(
      `
      UPDATE "users"
      SET ${fields.join(', ')}
      WHERE "id" = $${index}
      RETURNING ${USER_COLUMNS};
      `,
      values,
    );

    const row = this.extractFirstRow(result);
    return row ? this.mapRow(row) : null;
  }

  async setEmailVerificationToken(
    id: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE "users"
      SET "email_verification_token_hash" = $1,
          "email_verification_token_expires_at" = $2,
          "updated_at" = now()
      WHERE "id" = $3;
      `,
      [tokenHash, expiresAt, id],
    );
  }

  async findByValidEmailVerificationTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    const rows = await this.dataSource.query<UserRow[]>(
      `
      SELECT ${USER_COLUMNS}
      FROM "users"
      WHERE "email_verification_token_hash" = $1
        AND "email_verification_token_expires_at" > now()
      LIMIT 1;
      `,
      [tokenHash],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async markEmailVerified(id: string): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE "users"
      SET "email_verified" = true,
          "email_verification_token_hash" = NULL,
          "email_verification_token_expires_at" = NULL,
          "updated_at" = now()
      WHERE "id" = $1;
      `,
      [id],
    );
  }

  async setPasswordResetToken(
    id: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE "users"
      SET "password_reset_token_hash" = $1,
          "password_reset_token_expires_at" = $2,
          "updated_at" = now()
      WHERE "id" = $3;
      `,
      [tokenHash, expiresAt, id],
    );
  }

  async findByValidPasswordResetTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    const rows = await this.dataSource.query<UserRow[]>(
      `
      SELECT ${USER_COLUMNS}
      FROM "users"
      WHERE "password_reset_token_hash" = $1
        AND "password_reset_token_expires_at" > now()
      LIMIT 1;
      `,
      [tokenHash],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async clearPasswordResetToken(id: string): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE "users"
      SET "password_reset_token_hash" = NULL,
          "password_reset_token_expires_at" = NULL,
          "updated_at" = now()
      WHERE "id" = $1;
      `,
      [id],
    );
  }

  private extractFirstRow(result: unknown): UserRow | null {
    if (!Array.isArray(result) || result.length === 0) return null;
    const first: unknown = result[0];
    if (Array.isArray(first)) {
      return (first[0] as UserRow | undefined) ?? null;
    }
    return first as UserRow;
  }

  private mapRow(row: UserRow): User {
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      identificationNumber: row.identification_number,
      email: row.email,
      phone: row.phone,
      passwordHash: row.password_hash,
      photoUrl: row.photo_url,
      role: row.role,
      authProvider: row.auth_provider,
      emailVerified: row.email_verified,
      emailVerificationTokenHash: row.email_verification_token_hash,
      emailVerificationTokenExpiresAt: row.email_verification_token_expires_at,
      passwordResetTokenHash: row.password_reset_token_hash,
      passwordResetTokenExpiresAt: row.password_reset_token_expires_at,
      isBlocked: row.is_blocked,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
