import { randomBytes, scryptSync } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UserResponseDto } from './dto/user-response.dto.js';
import type { User } from './entities/user.entity.js';
import { UsersRepository } from './repositories/users.repository.js';

const UNIQUE_VIOLATION_CODE = '23505';

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  if ('code' in error && error.code === UNIQUE_VIOLATION_CODE) {
    return true;
  }
  if (
    'driverError' in error &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    'code' in error.driverError &&
    error.driverError.code === UNIQUE_VIOLATION_CODE
  ) {
    return true;
  }
  return false;
}

/**
 * Business logic layer for managing user accounts.
 */
@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  /**
   * Internal lookup used by AuthModule to verify user credentials.
   * Do not return this entity directly from HTTP controllers.
   */
  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(this.normalizeEmail(email));
  }

  /**
   * Retrieves the public representation of a user by identifier.
   */
  async findById(id: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.toResponse(user);
  }

  /**
   * Creates a new user account, hashing the password before persistence,
   * and returns its public representation without sensitive fields.
   */
  async create(data: CreateUserDto): Promise<UserResponseDto> {
    const { password = '', ...userFields } = data;
    const normalizedEmail = this.normalizeEmail(userFields.email);

    if (userFields.authProvider === 'local' && password.trim().length === 0) {
      throw new BadRequestException('Password is required for local accounts');
    }

    const passwordHash =
      password.trim().length > 0 ? this.hashPassword(password) : null;

    try {
      const user = await this.usersRepository.create({
        ...userFields,
        email: normalizedEmail,
        passwordHash,
      });
      return this.toResponse(user);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A user with this email or identification number already exists',
        );
      }
      throw error;
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derivedKey}`;
  }

  private toResponse(user: User): UserResponseDto {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      identificationNumber: user.identificationNumber,
      email: user.email,
      phone: user.phone,
      photoUrl: user.photoUrl,
      role: user.role,
      emailVerified: user.emailVerified,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
