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
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MailService } from '../../common/mail/mail.service.js';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import type { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { AuthResponseDto } from './dto/auth-response.dto.js';
import type { ForgotPasswordInput } from './schemas/forgot-password.schema.js';
import type { LoginInput } from './schemas/login.schema.js';
import type { RegisterInput } from './schemas/register.schema.js';
import type { ResendVerificationInput } from './schemas/resend-verification.schema.js';
import type { ResetPasswordInput } from './schemas/reset-password.schema.js';
import type { VerifyEmailInput } from './schemas/verify-email.schema.js';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const GENERIC_RESET_MESSAGE =
  'Si existe una cuenta con este correo electrónico, se ha enviado un enlace para restablecer la contraseña.';
const GENERIC_VERIFICATION_MESSAGE =
  'Si existe una cuenta no verificada con este correo electrónico, se ha enviado un enlace de confirmación.';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
  ) {}

  async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user?.passwordHash || !this.verifyPassword(input.password, user.passwordHash)) {
      throw new UnauthorizedException('Correo electrónico o contraseña inválidos');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('La cuenta de usuario está bloqueada');
    }
    if (!user.emailVerified) {
      throw new ForbiddenException(
        'Debes confirmar tu correo electrónico antes de iniciar sesión',
      );
    }

    const accessToken = await this.signAccessToken(user);
    return { accessToken, user: this.toUserResponse(user) };
  }

  /**
   * Registers a new local user account with role `user`, stores an email
   * verification token hash on the user record, and sends the confirmation email.
   */
  async register(
    input: RegisterInput,
  ): Promise<{ message: string; user: UserResponseDto }> {
    const existing = await this.usersService.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('Ya existe un usuario con este correo electrónico');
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

    await this.issueAndSendEmailVerification(user.id, user.email, user.firstName);

    return {
      message:
        'Cuenta creada correctamente. Te enviamos un correo electrónico para confirmar tu cuenta.',
      user,
    };
  }

  /**
   * Verifies a user's email address using a single-use confirmation token.
   */
  async verifyEmail(input: VerifyEmailInput): Promise<{ message: string }> {
    const tokenHash = this.hashToken(input.token);
    const user =
      await this.usersService.findByValidEmailVerificationTokenHash(tokenHash);
    if (!user) {
      throw new BadRequestException('Token de verificación de correo inválido o expirado');
    }

    await this.usersService.markEmailVerified(user.id);
    return { message: 'Correo electrónico verificado correctamente' };
  }

  /**
   * Issues and emails a fresh confirmation link without leaking account existence.
   */
  async resendVerificationEmail(
    input: ResendVerificationInput,
  ): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user || user.isBlocked || user.emailVerified) {
      return { message: GENERIC_VERIFICATION_MESSAGE };
    }

    await this.issueAndSendEmailVerification(user.id, user.email, user.firstName);
    return { message: GENERIC_VERIFICATION_MESSAGE };
  }

  /**
   * Generates a single-use password reset token, saves its hash on `users`,
   * and emails the reset link without leaking whether the email exists.
   */
  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user || user.isBlocked) {
      return { message: GENERIC_RESET_MESSAGE };
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.usersService.setPasswordResetToken(user.id, tokenHash, expiresAt);

    const resetLink = this.buildFrontendLink('reset-password', rawToken);
    await this.mailService.sendForgotPasswordEmail(
      user.email,
      user.firstName,
      resetLink,
    );

    return { message: GENERIC_RESET_MESSAGE };
  }

  /**
   * Validates a password reset token stored on `users`, updates the password,
   * and clears the reset token columns.
   */
  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const tokenHash = this.hashToken(input.token);
    const user =
      await this.usersService.findByValidPasswordResetTokenHash(tokenHash);
    if (!user) {
      throw new BadRequestException('Token de restablecimiento de contraseña inválido o expirado');
    }

    await this.usersService.update(user.id, {
      password: input.newPassword,
    });
    await this.usersService.clearPasswordResetToken(user.id);

    return { message: 'Contraseña actualizada correctamente' };
  }

  private async issueAndSendEmailVerification(
    userId: string,
    email: string,
    firstName: string,
  ): Promise<void> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    await this.usersService.setEmailVerificationToken(
      userId,
      tokenHash,
      expiresAt,
    );

    const confirmLink = this.buildFrontendLink('confirm-email', rawToken);
    await this.mailService.sendEmailConfirmationEmail(
      email,
      firstName,
      confirmLink,
    );
  }

  private buildFrontendLink(path: string, rawToken: string): string {
    const origin = this.configService
      .get<string>('APP_URL', 'http://localhost:5173')
      .replace(/\/+$/, '');
    return `${origin}/${path}?token=${encodeURIComponent(rawToken)}`;
  }

  private hashToken(rawToken: string): string {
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
