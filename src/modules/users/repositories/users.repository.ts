import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthProvider, User, UserRole } from '../entities/user.entity.js';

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
  is_blocked: boolean;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.dataSource.query<UserRow[]>(
      `SELECT * FROM "users" WHERE "email" = $1 LIMIT 1;`,
      [email],
    );
    const row = rows[0];
    if (!row) return null;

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
      isBlocked: row.is_blocked,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
