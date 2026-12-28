import { randomBytes, scryptSync } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import type { MailService } from '../../common/mail/mail.service.js';
import type { User } from '../users/entities/user.entity.js';
import type {
  CreateUserData,
  UsersRepository,
} from '../users/repositories/users.repository.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

function createStoredHash(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const keyHex = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${keyHex}`;
}

const sampleRegisterInput = {
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  password: 'StrongPassword123',
  phone: '0991234567',
};

describe('AuthService', () => {
  const mockUsersService = {
    findByEmail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    setEmailVerificationToken: vi.fn(),
    findByValidEmailVerificationTokenHash: vi.fn(),
    markEmailVerified: vi.fn(),
    setPasswordResetToken: vi.fn(),
    findByValidPasswordResetTokenHash: vi.fn(),
    clearPasswordResetToken: vi.fn(),
  };

  const mockJwtService = {
    signAsync: vi.fn(),
  };

  const mockConfigService = {
    get: vi.fn((_key: string, fallback?: string) => fallback ?? 'http://localhost:5173'),
  };

  const mockMailService = {
    sendEmailConfirmationEmail: vi.fn(),
    sendForgotPasswordEmail: vi.fn(),
  };

  let authService: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockMailService.sendEmailConfirmationEmail.mockResolvedValue(undefined);
    mockMailService.sendForgotPasswordEmail.mockResolvedValue(undefined);
    authService = new AuthService(
      mockUsersService as unknown as UsersService,
      mockJwtService as unknown as JwtService,
      mockConfigService as unknown as ConfigService,
      mockMailService as unknown as MailService,
    );
  });

  describe('register', () => {
    it('should register a new user, store verification token hash, send confirmation email, and return message without JWT', async () => {
      const publicUser = {
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        phone: '0991234567',
        photoUrl: null,
        role: 'user' as const,
        emailVerified: false,
        isBlocked: false,
        createdAt: new Date('2026-12-27T00:00:00Z'),
        updatedAt: new Date('2026-12-27T00:00:00Z'),
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(publicUser);

      const result = await authService.register(sampleRegisterInput);

      expect(mockUsersService.findByEmail).toHaveBeenCalledWith('ana@correo.com');
      expect(mockUsersService.create).toHaveBeenCalledWith({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        phone: '0991234567',
        password: 'StrongPassword123',
        photoUrl: null,
        role: 'user',
        authProvider: 'local',
      });
      expect(mockUsersService.setEmailVerificationToken).toHaveBeenCalledTimes(1);
      expect(mockMailService.sendEmailConfirmationEmail).toHaveBeenCalledWith(
        'ana@correo.com',
        'Ana',
        expect.stringContaining('http://localhost:5173/confirm-email?token='),
      );
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
      expect(result).toEqual({
        message:
          'Cuenta creada correctamente. Te enviamos un correo electrónico para confirmar tu cuenta.',
        user: publicUser,
      });
      expect('accessToken' in result).toBe(false);
      expect('password' in result.user).toBe(false);
      expect('passwordHash' in result.user).toBe(false);
    });

    it('should default phone to null when omitted', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue({
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        phone: null,
        photoUrl: null,
        role: 'user',
        emailVerified: false,
        isBlocked: false,
        createdAt: new Date('2026-12-27T00:00:00Z'),
        updatedAt: new Date('2026-12-27T00:00:00Z'),
      });
      mockJwtService.signAsync.mockResolvedValue('signed-jwt-token');

      await authService.register({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
      });

      expect(mockUsersService.create).toHaveBeenCalledWith(
        expect.objectContaining({ phone: null, role: 'user' }),
      );
    });

    it('should throw ConflictException when email already exists', async () => {
      mockUsersService.findByEmail.mockResolvedValue({ id: USER_ID });

      await expect(authService.register(sampleRegisterInput)).rejects.toThrow(
        ConflictException,
      );
      expect(mockUsersService.create).not.toHaveBeenCalled();
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should propagate errors from UsersService.create', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockRejectedValueOnce(
        new ConflictException(
          'A user with this email or identification number already exists',
        ),
      );

      await expect(authService.register(sampleRegisterInput)).rejects.toThrow(
        ConflictException,
      );

      mockUsersService.create.mockRejectedValueOnce(
        new InternalServerErrorException('Database error'),
      );

      await expect(authService.register(sampleRegisterInput)).rejects.toThrow(
        InternalServerErrorException,
      );
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should store scryptSync salt:hashHex via real UsersService compatible with login', async () => {
      let persistedUser: User | null = null;
      const fakeRepository = {
        findByEmail: vi.fn().mockImplementation(() => Promise.resolve(persistedUser)),
        create: vi.fn().mockImplementation((data: CreateUserData) => {
          persistedUser = {
            id: USER_ID,
            firstName: data.firstName,
            lastName: data.lastName,
            identificationNumber: data.identificationNumber,
            email: data.email,
            phone: data.phone,
            passwordHash: data.passwordHash,
            photoUrl: data.photoUrl,
            role: data.role,
            authProvider: data.authProvider,
            emailVerified: false,
            isBlocked: false,
            createdAt: new Date('2026-12-27T00:00:00Z'),
            updatedAt: new Date('2026-12-27T00:00:00Z'),
          };
          return Promise.resolve(persistedUser);
        }),
        setEmailVerificationToken: vi.fn().mockResolvedValue(undefined),
      };

      const realUsersService = new UsersService(
        fakeRepository as unknown as UsersRepository,
      );
      const integratedAuthService = new AuthService(
        realUsersService,
        mockJwtService as unknown as JwtService,
        mockConfigService as unknown as ConfigService,
        mockMailService as unknown as MailService,
      );
      mockJwtService.signAsync.mockResolvedValue('integration-jwt');

      const registered = await integratedAuthService.register(sampleRegisterInput);

      expect(registered.message).toContain('correo electrónico');
      expect('accessToken' in registered).toBe(false);
      expect(registered.user.role).toBe('user');
      expect('password' in registered.user).toBe(false);
      expect('passwordHash' in registered.user).toBe(false);

      const stored = persistedUser as User | null;
      expect(stored?.passwordHash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
      expect(stored?.passwordHash).not.toContain(sampleRegisterInput.password);

      await expect(
        integratedAuthService.login({
          email: sampleRegisterInput.email,
          password: sampleRegisterInput.password,
        }),
      ).rejects.toThrow(ForbiddenException);

      if (stored) {
        stored.emailVerified = true;
      }

      const loggedIn = await integratedAuthService.login({
        email: sampleRegisterInput.email,
        password: sampleRegisterInput.password,
      });

      expect(loggedIn.accessToken).toBe('integration-jwt');
      expect(loggedIn.user.id).toBe(USER_ID);
      expect('passwordHash' in loggedIn.user).toBe(false);
    });
  });

  describe('login', () => {
    it('should log in an existing user with valid credentials', async () => {
      const existingUser: User = {
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        phone: null,
        passwordHash: createStoredHash('StrongPassword123'),
        photoUrl: null,
        role: 'user',
        authProvider: 'local',
        emailVerified: true,
        isBlocked: false,
        createdAt: new Date('2026-12-27T00:00:00Z'),
        updatedAt: new Date('2026-12-27T00:00:00Z'),
      };
      mockUsersService.findByEmail.mockResolvedValue(existingUser);
      mockJwtService.signAsync.mockResolvedValue('login-jwt');

      const result = await authService.login({
        email: 'ana@correo.com',
        password: 'StrongPassword123',
      });

      expect(result.accessToken).toBe('login-jwt');
      expect(result.user.id).toBe(USER_ID);
      expect('passwordHash' in result.user).toBe(false);
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: USER_ID,
        passwordHash: createStoredHash('CorrectPassword123'),
        isBlocked: false,
      });

      await expect(
        authService.login({
          email: 'ana@correo.com',
          password: 'WrongPassword123',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw ForbiddenException for blocked user', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: USER_ID,
        passwordHash: createStoredHash('StrongPassword123'),
        isBlocked: true,
        emailVerified: true,
      });

      await expect(
        authService.login({
          email: 'ana@correo.com',
          password: 'StrongPassword123',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for unverified email', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: USER_ID,
        passwordHash: createStoredHash('StrongPassword123'),
        isBlocked: false,
        emailVerified: false,
      });

      await expect(
        authService.login({
          email: 'ana@correo.com',
          password: 'StrongPassword123',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('email verification', () => {
    it('throws BadRequestException when verification token is invalid or expired', async () => {
      mockUsersService.findByValidEmailVerificationTokenHash.mockResolvedValue(null);

      await expect(
        authService.verifyEmail({ token: 'a'.repeat(32) }),
      ).rejects.toThrow(BadRequestException);
    });

    it('marks user email as verified when token is valid', async () => {
      mockUsersService.findByValidEmailVerificationTokenHash.mockResolvedValue({
        id: USER_ID,
      });
      mockUsersService.markEmailVerified.mockResolvedValue(undefined);

      const res = await authService.verifyEmail({ token: 'c'.repeat(32) });

      expect(res.message).toBe('Correo electrónico verificado correctamente');
      expect(mockUsersService.markEmailVerified).toHaveBeenCalledWith(USER_ID);
    });

    it('resends verification email only for existing unverified unblocked users', async () => {
      mockUsersService.findByEmail.mockResolvedValueOnce({
        id: USER_ID,
        email: 'ana@correo.com',
        firstName: 'Ana',
        emailVerified: true,
        isBlocked: false,
      });
      await authService.resendVerificationEmail({ email: 'ana@correo.com' });
      expect(mockMailService.sendEmailConfirmationEmail).not.toHaveBeenCalled();

      mockUsersService.findByEmail.mockResolvedValueOnce({
        id: USER_ID,
        email: 'ana@correo.com',
        firstName: 'Ana',
        emailVerified: false,
        isBlocked: false,
      });
      const res = await authService.resendVerificationEmail({
        email: 'ana@correo.com',
      });
      expect(res.message).toContain('Si existe una cuenta no verificada');
      expect(mockUsersService.setEmailVerificationToken).toHaveBeenCalledTimes(1);
      expect(mockMailService.sendEmailConfirmationEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe('password reset', () => {
    it('returns generic message without creating a token when email does not exist', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const res = await authService.forgotPassword({ email: 'ghost@correo.com' });

      expect(res.message).toContain('Si existe una cuenta con este correo electrónico');
      expect(mockUsersService.setPasswordResetToken).not.toHaveBeenCalled();
      expect(mockMailService.sendForgotPasswordEmail).not.toHaveBeenCalled();
    });

    it('stores hashed reset token on users and sends forgot-password email via MailService', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: USER_ID,
        firstName: 'Ana',
        email: 'ana@correo.com',
        isBlocked: false,
      });
      mockUsersService.setPasswordResetToken.mockResolvedValue(undefined);

      const res = await authService.forgotPassword({ email: 'ana@correo.com' });

      expect(res.message).toContain('Si existe una cuenta con este correo electrónico');
      expect(mockUsersService.setPasswordResetToken).toHaveBeenCalledTimes(1);
      const [userId, hash, expiresAt] = mockUsersService.setPasswordResetToken
        .mock.calls[0] as [string, string, Date];
      expect(userId).toBe(USER_ID);
      expect(hash).toHaveLength(64);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(mockMailService.sendForgotPasswordEmail).toHaveBeenCalledWith(
        'ana@correo.com',
        'Ana',
        expect.stringContaining('http://localhost:5173/reset-password?token='),
      );
    });

    it('throws BadRequestException when reset token is invalid or expired', async () => {
      mockUsersService.findByValidPasswordResetTokenHash.mockResolvedValue(null);

      await expect(
        authService.resetPassword({
          token: 'a'.repeat(32),
          newPassword: 'NewStrongPassword123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('updates password and clears reset token columns when valid', async () => {
      mockUsersService.findByValidPasswordResetTokenHash.mockResolvedValue({
        id: USER_ID,
      });
      mockUsersService.update.mockResolvedValue({ id: USER_ID });
      mockUsersService.clearPasswordResetToken.mockResolvedValue(undefined);

      const res = await authService.resetPassword({
        token: 'b'.repeat(32),
        newPassword: 'NewStrongPassword123',
      });

      expect(res.message).toBe('Contraseña actualizada correctamente');
      expect(mockUsersService.update).toHaveBeenCalledWith(USER_ID, {
        password: 'NewStrongPassword123',
      });
      expect(mockUsersService.clearPasswordResetToken).toHaveBeenCalledWith(USER_ID);
    });
  });
});
