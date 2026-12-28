import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UserResponseDto } from './dto/user-response.dto.js';
import type { User } from './entities/user.entity.js';
import {
  type UpdateUserData,
  UsersRepository,
} from './repositories/users.repository.js';
import type { ChangePasswordInput } from './schemas/change-password.schema.js';
import type { UpdateUserInput } from './schemas/update-user.schema.js';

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

  /**
   * Updates allowed profile fields for an existing user and returns its
   * public representation without sensitive fields.
   */
  async update(id: string, data: UpdateUserInput): Promise<UserResponseDto> {
    const { password, ...userFields } = data;
    const updateData: UpdateUserData = {
      ...userFields,
    };

    if (userFields.email !== undefined) {
      updateData.email = this.normalizeEmail(userFields.email);
    }

    if (password !== undefined) {
      if (password.trim().length === 0) {
        throw new BadRequestException('Password cannot be empty');
      }
      updateData.passwordHash = this.hashPassword(password);
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException(
        'At least one field must be provided for update',
      );
    }

    try {
      const updated = await this.usersRepository.update(id, updateData);
      if (!updated) {
        throw new NotFoundException('User not found');
      }
      return this.toResponse(updated);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A user with this email or identification number already exists',
        );
      }
      throw error;
    }
  }

  /**
   * Changes the authenticated user's password after verifying the current password.
   */
  async changePassword(
    id: string,
    input: ChangePasswordInput,
  ): Promise<{ message: string }> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (!user.passwordHash) {
      throw new BadRequestException(
        'Password change is not available for this account',
      );
    }
    if (!this.verifyPassword(input.currentPassword, user.passwordHash)) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    const passwordHash = this.hashPassword(input.newPassword);
    await this.usersRepository.update(id, { passwordHash });

    return { message: 'Password updated successfully' };
  }

  /**
   * Stores the hashed email verification token and expiration on the user record.
   */
  async setEmailVerificationToken(
    id: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.usersRepository.setEmailVerificationToken(id, tokenHash, expiresAt);
  }

  /**
   * Finds a user by an active, unexpired email verification token hash.
   */
  async findByValidEmailVerificationTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    return this.usersRepository.findByValidEmailVerificationTokenHash(tokenHash);
  }

  /**
   * Marks the user's email as verified and clears the verification token fields.
   */
  async markEmailVerified(id: string): Promise<void> {
    await this.usersRepository.markEmailVerified(id);
  }

  /**
   * Stores the hashed password reset token and expiration on the user record.
   */
  async setPasswordResetToken(
    id: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.usersRepository.setPasswordResetToken(id, tokenHash, expiresAt);
  }

  /**
   * Finds a user by an active, unexpired password reset token hash.
   */
  async findByValidPasswordResetTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    return this.usersRepository.findByValidPasswordResetTokenHash(tokenHash);
  }

  /**
   * Clears the password reset token fields after a successful password change.
   */
  async clearPasswordResetToken(id: string): Promise<void> {
    await this.usersRepository.clearPasswordResetToken(id);
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derivedKey}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, expectedHex] = storedHash.split(':');
    if (!salt || !expectedHex) {
      return false;
    }
    const derivedKey = scryptSync(password, salt, 64);
    const expectedKey = Buffer.from(expectedHex, 'hex');
    if (derivedKey.length !== expectedKey.length) {
      return false;
    }
    return timingSafeEqual(derivedKey, expectedKey);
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
