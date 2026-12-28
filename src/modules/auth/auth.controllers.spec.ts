import {
  ConflictException,
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { MailService } from '../../common/mail/mail.service.js';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import { UsersService } from '../users/users.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { registerSchema } from './schemas/register.schema.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

const samplePublicUser: UserResponseDto = {
  id: USER_ID,
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  photoUrl: null,
  role: 'user',
  emailVerified: false,
  isBlocked: false,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T00:00:00Z'),
};

describe('AuthController', () => {
  let controller: AuthController;

  const mockUsersService = {
    findByEmail: vi.fn(),
    create: vi.fn(),
    setEmailVerificationToken: vi.fn(),
  };

  const mockMailService = {
    sendEmailConfirmationEmail: vi.fn(),
    sendForgotPasswordEmail: vi.fn(),
  };

  const mockJwtService = {
    signAsync: vi.fn(),
    verifyAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: MailService, useValue: mockMailService },
        { provide: JwtService, useValue: mockJwtService },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, fallback?: string) => fallback),
            getOrThrow: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should register a user and return confirmation message and public user without accessToken', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);
    mockUsersService.create.mockResolvedValue(samplePublicUser);

    const result = await controller.register({
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: '1312345678',
      email: 'ana@correo.com',
      password: 'StrongPassword123',
      phone: '0991234567',
    });

    expect(result).toEqual({
      message:
        'Cuenta creada correctamente. Te enviamos un correo electrónico para confirmar tu cuenta.',
      user: samplePublicUser,
    });
    expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    expect('password' in result.user).toBe(false);
    expect('passwordHash' in result.user).toBe(false);
  });
});

describe('AuthController HTTP register & validation', () => {
  let app: INestApplication<App>;

  const mockAuthService = {
    login: vi.fn(),
    register: vi.fn(),
  };

  const mockJwtService = {
    signAsync: vi.fn(),
    verifyAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: JwtService, useValue: mockJwtService },
        {
          provide: ConfigService,
          useValue: { getOrThrow: vi.fn().mockReturnValue('test-secret') },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should register a new user on POST /api/auth/register (201)', async () => {
    mockAuthService.register.mockResolvedValue({
      message:
        'Cuenta creada correctamente. Te enviamos un correo electrónico para confirmar tu cuenta.',
      user: samplePublicUser,
    });

    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: '  Ana ',
        lastName: ' Ríos ',
        identificationNumber: '1312345678',
        email: '  Ana@Correo.COM ',
        password: 'StrongPassword123',
        phone: '0991234567',
      })
      .expect(201);

    expect(mockAuthService.register).toHaveBeenCalledWith({
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: '1312345678',
      email: 'ana@correo.com',
      password: 'StrongPassword123',
      phone: '0991234567',
    });

    const body = response.body as {
      message: string;
      user: Record<string, unknown>;
    };
    expect(body.message).toContain('correo electrónico');
    expect('accessToken' in body).toBe(false);
    expect(body.user['email']).toBe('ana@correo.com');
    expect(body.user['role']).toBe('user');
    expect('password' in body.user).toBe(false);
    expect('passwordHash' in body.user).toBe(false);
  });

  it('should accept registration without optional phone', async () => {
    mockAuthService.register.mockResolvedValue({
      message:
        'Cuenta creada correctamente. Te enviamos un correo electrónico para confirmar tu cuenta.',
      user: samplePublicUser,
    });

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
      })
      .expect(201);

    expect(mockAuthService.register).toHaveBeenCalledTimes(1);
  });

  it('should reject missing required fields (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'ana@correo.com' })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  it('should reject invalid email (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'invalid-email',
        password: 'StrongPassword123',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  it('should reject password shorter than 8 characters (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'short',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  it('should reject unknown or protected fields like role/authProvider (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
        role: 'admin',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
        authProvider: 'google',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  it('should return 409 when email is already registered', async () => {
    mockAuthService.register.mockRejectedValue(
      new ConflictException('A user with this email already exists'),
    );

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        identificationNumber: '1312345678',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
      })
      .expect(409);
  });

  it('should keep POST /api/auth/login returning 200', async () => {
    mockAuthService.login.mockResolvedValue({
      accessToken: 'login-jwt',
      user: samplePublicUser,
    });

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'ana@correo.com',
        password: 'StrongPassword123',
      })
      .expect(200);

    expect(mockAuthService.login).toHaveBeenCalledTimes(1);
  });
});

describe('registerSchema', () => {
  it('should reject whitespace-only password', () => {
    const result = registerSchema.safeParse({
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: '1312345678',
      email: 'ana@correo.com',
      password: '        ',
    });
    expect(result.success).toBe(false);
  });
});
