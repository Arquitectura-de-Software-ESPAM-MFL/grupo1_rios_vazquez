import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import type { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { AuthResponseDto } from './dto/auth-response.dto.js';
import { PasswordResetRepository } from './repositories/password-reset.repository.js';
import type { ForgotPasswordInput } from './schemas/forgot-password.schema.js';
import type { LoginInput } from './schemas/login.schema.js';
import type { RegisterInput } from './schemas/register.schema.js';
import type { ResetPasswordInput } from './schemas/reset-password.schema.js';

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const GENERIC_RESET_MESSAGE =
  'If an account exists for this email, a password reset link has been generated.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly passwordResetRepository: PasswordResetRepository,
  ) {}

  async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user?.passwordHash || !this.verifyPassword(input.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User account is blocked');
    }

    const accessToken = await this.signAccessToken(user);
    return { accessToken, user: this.toUserResponse(user) };
  }

  /**
   * Registers a new local user account with role `user`.
   * Delegates password hashing (`scryptSync` in `salt:hashHex` format),
   * email normalization, and persistence to `UsersService.create()`
   * to avoid double-hashing and duplicating user creation logic.
   */
  async register(input: RegisterInput): Promise<AuthResponseDto> {
    const existing = await this.usersService.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const user = await this.usersService.create({
      firstName: input.firstName,
      lastName: input.lastName,
      identificationNumber: input.identificationNumber,
      email: input.email,
      phone: input.phone ?? null,
      password: input.password,
      photoUrl: null,
      role: 'user',
      authProvider: 'local',
    });

    const accessToken = await this.signAccessToken(user);
    return { accessToken, user };
  }

  /**
   * Generates a single-use password reset token without leaking whether the email exists.
   */
  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user || user.isBlocked) {
      return { message: GENERIC_RESET_MESSAGE };
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.passwordResetRepository.createToken(user.id, tokenHash, expiresAt);

    if (process.env.NODE_ENV !== 'production') {
      const origin = process.env.APP_URL ?? 'http://localhost:5173';
      this.logger.log(
        `Password reset link for ${user.email}: ${origin}/reset-password?token=${rawToken}`,
      );
    }

    return { message: GENERIC_RESET_MESSAGE };
  }

  /**
   * Validates a password reset token, updates the user's password, and invalidates the token.
   */
  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const tokenHash = this.hashResetToken(input.token);
    const record = await this.passwordResetRepository.findValidByHash(tokenHash);
    if (!record) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    await this.usersService.update(record.userId, {
      password: input.newPassword,
    });
    await this.passwordResetRepository.markUsed(record.id);

    return { message: 'Password updated successfully' };
  }

  private hashResetToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private signAccessToken(
    user: Pick<User, 'id' | 'firstName' | 'email' | 'role'>,
  ): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      user: user.firstName,
      email: user.email,
      role: user.role,
    });
  }

  private verifyPassword(plainPassword: string, storedHash: string): boolean {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;

    const storedKey = Buffer.from(keyHex, 'hex');
    const derivedKey = scryptSync(plainPassword, salt, 64);
    if (storedKey.length !== derivedKey.length) return false;

    return timingSafeEqual(storedKey, derivedKey);
  }

  private toUserResponse(user: User): UserResponseDto {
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
