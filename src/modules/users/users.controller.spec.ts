import { scryptSync, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  type INestApplication,
  NotFoundException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { ImageProcessingService } from '../../common/media/image-processing.service.js';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UserResponseDto } from './dto/user-response.dto.js';
import type { User } from './entities/user.entity.js';
import { UsersRepository } from './repositories/users.repository.js';
import { createUserSchema } from './schemas/create-user.schema.js';
import { updateUserSchema } from './schemas/update-user.schema.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';

const sampleUser: User = {
  id: USER_ID,
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  passwordHash: 'abcdef0123456789:0123456789abcdef',
  photoUrl: 'https://example.com/photo.png',
  role: 'user',
  authProvider: 'local',
  emailVerified: false,
  isBlocked: false,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T00:00:00Z'),
};

const samplePublicUser: UserResponseDto = {
  id: sampleUser.id,
  firstName: sampleUser.firstName,
  lastName: sampleUser.lastName,
  identificationNumber: sampleUser.identificationNumber,
  email: sampleUser.email,
  phone: sampleUser.phone,
  photoUrl: sampleUser.photoUrl,
  role: sampleUser.role,
  emailVerified: sampleUser.emailVerified,
  isBlocked: sampleUser.isBlocked,
  createdAt: sampleUser.createdAt,
  updatedAt: sampleUser.updatedAt,
};

const sampleCreateDto: CreateUserDto = {
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: '  Ana@Correo.com  ',
  phone: '0991234567',
  password: 'StrongPassword123',
  photoUrl: 'https://example.com/photo.png',
  role: 'user',
  authProvider: 'local',
};

const userRequest = {
  user: {
    sub: USER_ID,
    email: 'ana@correo.com',
    role: 'user',
  },
} as AuthenticatedRequest;

const adminRequest = {
  user: {
    sub: OTHER_USER_ID,
    email: 'admin@correo.com',
    role: 'admin',
  },
} as AuthenticatedRequest;

describe('UsersController', () => {
  let controller: UsersController;
  let injectedService: UsersService;

  const mockUsersService = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: ImageProcessingService,
          useValue: {
            validateImageFile: vi.fn(),
            processAndSave: vi.fn().mockResolvedValue({
              normalUrl: '/uploads/avatars/user-1.webp',
              thumbnailUrl: '/uploads/avatars/user-1-thumb.webp',
              normalPath: '/tmp/user-1.webp',
              thumbnailPath: '/tmp/user-1-thumb.webp',
            }),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
    injectedService = module.get<UsersService>(UsersService);
  });

  it('should be defined and inject UsersService properly', () => {
    expect(controller).toBeDefined();
    expect(injectedService).toBe(mockUsersService);
  });

  it('should return authenticated user profile using JWT sub on getMe', async () => {
    mockUsersService.findById.mockResolvedValue(samplePublicUser);

    const result = await controller.getMe(userRequest);

    expect(mockUsersService.findById).toHaveBeenCalledWith(USER_ID);
    expect(result).toEqual(samplePublicUser);
    expect('passwordHash' in result).toBe(false);
  });

  it('should delegate findOne by id to UsersService', async () => {
    mockUsersService.findById.mockResolvedValue(samplePublicUser);

    const result = await controller.findOne(OTHER_USER_ID);

    expect(mockUsersService.findById).toHaveBeenCalledWith(OTHER_USER_ID);
    expect(result).toEqual(samplePublicUser);
  });

  it('should delegate create to UsersService for standard user role', async () => {
    mockUsersService.create.mockResolvedValue(samplePublicUser);

    const result = await controller.create(userRequest, {
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: '1312345678',
      email: 'ana@correo.com',
      phone: '0991234567',
      password: 'StrongPassword123',
      photoUrl: 'https://example.com/photo.png',
      role: 'user',
      authProvider: 'local',
    });

    expect(mockUsersService.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual(samplePublicUser);
    expect('passwordHash' in result).toBe(false);
  });

  it('should reject non-admin creating an admin user', () => {
    expect(() =>
      controller.create(userRequest, {
        firstName: 'Bad',
        lastName: 'Actor',
        identificationNumber: null,
        email: 'bad@correo.com',
        phone: null,
        password: 'StrongPassword123',
        photoUrl: null,
        role: 'admin',
        authProvider: 'local',
      }),
    ).toThrow(ForbiddenException);
    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it.each(['google', 'apple'] as const)(
    'should reject direct controller create with unverified %s provider',
    (authProvider) => {
      expect(() =>
        controller.create(userRequest, {
          firstName: 'Spoofed',
          lastName: 'User',
          identificationNumber: null,
          email: 'spoofed@correo.com',
          phone: null,
          password: 'StrongPassword123',
          photoUrl: null,
          role: 'user',
          authProvider: authProvider as 'local',
        }),
      ).toThrow(ForbiddenException);
      expect(mockUsersService.create).not.toHaveBeenCalled();
    },
  );

  it('should allow admin to create an admin user', async () => {
    const adminPublic: UserResponseDto = {
      id: samplePublicUser.id,
      firstName: samplePublicUser.firstName,
      lastName: samplePublicUser.lastName,
      identificationNumber: samplePublicUser.identificationNumber,
      email: samplePublicUser.email,
      phone: samplePublicUser.phone,
      photoUrl: samplePublicUser.photoUrl,
      role: 'admin',
      emailVerified: samplePublicUser.emailVerified,
      isBlocked: samplePublicUser.isBlocked,
      createdAt: samplePublicUser.createdAt,
      updatedAt: samplePublicUser.updatedAt,
    };
    mockUsersService.create.mockResolvedValue(adminPublic);

    const result = await controller.create(adminRequest, {
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: null,
      email: 'ana@correo.com',
      phone: null,
      password: 'StrongPassword123',
      photoUrl: null,
      role: 'admin',
      authProvider: 'local',
    });

    expect(mockUsersService.create).toHaveBeenCalledTimes(1);
    expect(result.role).toBe('admin');
  });

  it('should allow user to update their own profile', async () => {
    mockUsersService.update.mockResolvedValue(samplePublicUser);

    const result = await controller.update(USER_ID, userRequest, {
      firstName: 'Ana María',
    });

    expect(mockUsersService.update).toHaveBeenCalledWith(USER_ID, {
      firstName: 'Ana María',
    });
    expect(result).toEqual(samplePublicUser);
  });

  it('should forbid non-admin from updating another user', () => {
    expect(() =>
      controller.update(OTHER_USER_ID, userRequest, { firstName: 'Hack' }),
    ).toThrow(ForbiddenException);
    expect(mockUsersService.update).not.toHaveBeenCalled();
  });

  it('should allow admin to update another user', async () => {
    mockUsersService.update.mockResolvedValue(samplePublicUser);

    await controller.update(USER_ID, adminRequest, { firstName: 'Ana Admin' });

    expect(mockUsersService.update).toHaveBeenCalledWith(USER_ID, {
      firstName: 'Ana Admin',
    });
  });
});

describe('UsersController HTTP security & validation', () => {
  let app: INestApplication<App>;

  const mockUsersService = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };

  const mockJwtService = {
    verifyAsync: vi.fn(),
  };

  const mockConfigService = {
    getOrThrow: vi.fn().mockReturnValue('test-secret'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockJwtService.verifyAsync.mockResolvedValue({
      sub: USER_ID,
      email: 'ana@correo.com',
      role: 'user',
    });

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        JwtAuthGuard,
        { provide: UsersService, useValue: mockUsersService },
        {
          provide: ImageProcessingService,
          useValue: {
            validateImageFile: vi.fn(),
            processAndSave: vi.fn(),
          },
        },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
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

  it('should reject GET /api/users/me without Authorization header', async () => {
    await request(app.getHttpServer()).get('/api/users/me').expect(401);
  });

  it('should reject GET /api/users/me with an invalid token', async () => {
    mockJwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

    await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('should resolve GET /api/users/me before /:id and hide passwordHash', async () => {
    mockUsersService.findById.mockResolvedValue(samplePublicUser);

    const response = await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(mockUsersService.findById).toHaveBeenCalledWith(USER_ID);
    const body = response.body as Record<string, unknown>;
    expect(body['id']).toBe(USER_ID);
    expect('passwordHash' in body).toBe(false);
  });

  it('should return 400 when GET /api/users/:id receives a non-UUID', async () => {
    await request(app.getHttpServer())
      .get('/api/users/not-a-uuid')
      .set('Authorization', 'Bearer valid-token')
      .expect(400);
  });

  it('should return 404 when GET /api/users/:id targets a missing user', async () => {
    mockUsersService.findById.mockRejectedValue(
      new NotFoundException('User not found'),
    );

    await request(app.getHttpServer())
      .get(`/api/users/${OTHER_USER_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .expect(404);
  });

  it('should reject POST /api/users with invalid payload (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Ana', email: 'not-an-email' })
      .expect(400);

    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it.each(['google', 'apple'] as const)(
    'should reject POST /api/users with unverified %s provider (400)',
    async (authProvider) => {
      await request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', 'Bearer valid-token')
        .send({
          firstName: 'Ana',
          lastName: 'Ríos',
          email: 'spoofed@correo.com',
          authProvider,
        })
        .expect(400);

      expect(mockUsersService.create).not.toHaveBeenCalled();
    },
  );

  it.each(['google', 'apple'] as const)(
    'should reject POST /api/users with unverified %s provider even if password is sent (400)',
    async (authProvider) => {
      await request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', 'Bearer valid-token')
        .send({
          firstName: 'Ana',
          lastName: 'Ríos',
          email: 'spoofed@correo.com',
          password: 'StrongPassword123',
          authProvider,
        })
        .expect(400);

      expect(mockUsersService.create).not.toHaveBeenCalled();
    },
  );

  it('should return 403 on POST /api/users when non-admin sends role admin', async () => {
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', 'Bearer valid-token')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
        role: 'admin',
      })
      .expect(403);

    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it('should accept valid POST /api/users and return 201 without passwordHash', async () => {
    mockUsersService.create.mockResolvedValue(samplePublicUser);

    const response = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', 'Bearer valid-token')
      .send({
        firstName: 'Ana',
        lastName: 'Ríos',
        email: '  Ana@Correo.com  ',
        password: 'StrongPassword123',
      })
      .expect(201);

    expect(mockUsersService.create).toHaveBeenCalledWith({
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: null,
      email: 'ana@correo.com',
      phone: null,
      password: 'StrongPassword123',
      photoUrl: null,
      role: 'user',
      authProvider: 'local',
    });
    const body = response.body as Record<string, unknown>;
    expect('passwordHash' in body).toBe(false);
  });

  it('should reject PATCH /api/users/:id when payload contains protected fields', async () => {
    await request(app.getHttpServer())
      .patch(`/api/users/${USER_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({ role: 'admin', firstName: 'Ana' })
      .expect(400);

    expect(mockUsersService.update).not.toHaveBeenCalled();
  });

  it('should reject PATCH /api/users/:id when body is empty', async () => {
    await request(app.getHttpServer())
      .patch(`/api/users/${USER_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({})
      .expect(400);

    expect(mockUsersService.update).not.toHaveBeenCalled();
  });

  it('should return 403 on PATCH /api/users/:id for another user', async () => {
    await request(app.getHttpServer())
      .patch(`/api/users/${OTHER_USER_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Blocked' })
      .expect(403);

    expect(mockUsersService.update).not.toHaveBeenCalled();
  });
});

describe('Users Zod schemas', () => {
  it('should apply defaults and normalize email in createUserSchema', () => {
    const parsed = createUserSchema.parse({
      firstName: '  Ana ',
      lastName: ' Ríos ',
      email: '  ANA@Correo.COM ',
      password: 'StrongPassword123',
    });

    expect(parsed).toEqual({
      firstName: 'Ana',
      lastName: 'Ríos',
      identificationNumber: null,
      email: 'ana@correo.com',
      phone: null,
      password: 'StrongPassword123',
      photoUrl: null,
      role: 'user',
      authProvider: 'local',
    });
  });

  it('should reject local account without password in createUserSchema', () => {
    const result = createUserSchema.safeParse({
      firstName: 'Ana',
      lastName: 'Ríos',
      email: 'ana@correo.com',
      authProvider: 'local',
    });
    expect(result.success).toBe(false);
  });

  it('should reject google and apple providers in createUserSchema', () => {
    for (const authProvider of ['google', 'apple'] as const) {
      const withoutPassword = createUserSchema.safeParse({
        firstName: 'Ana',
        lastName: 'Ríos',
        email: 'ana@correo.com',
        authProvider,
      });
      expect(withoutPassword.success).toBe(false);

      const withPassword = createUserSchema.safeParse({
        firstName: 'Ana',
        lastName: 'Ríos',
        email: 'ana@correo.com',
        password: 'StrongPassword123',
        authProvider,
      });
      expect(withPassword.success).toBe(false);
    }
  });

  it('should reject protected fields in updateUserSchema', () => {
    for (const protectedField of [
      { id: USER_ID },
      { role: 'admin' },
      { authProvider: 'google' },
      { emailVerified: true },
      { isBlocked: true },
      { passwordHash: 'abc:def' },
    ]) {
      const result = updateUserSchema.safeParse(protectedField);
      expect(result.success).toBe(false);
    }
  });
});

describe('UsersService', () => {
  let service: UsersService;

  const mockUsersRepository = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: UsersRepository,
          useValue: mockUsersRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should normalize email and delegate findByEmail to UsersRepository', async () => {
    mockUsersRepository.findByEmail.mockResolvedValue(sampleUser);

    const result = await service.findByEmail('  ANA@CORREO.COM ');

    expect(mockUsersRepository.findByEmail).toHaveBeenCalledWith(
      'ana@correo.com',
    );
    expect(result).toEqual(sampleUser);
  });

  it('should return null when findByEmail finds no user', async () => {
    mockUsersRepository.findByEmail.mockResolvedValue(null);

    const result = await service.findByEmail('missing@correo.com');

    expect(result).toBeNull();
  });

  it('should delegate findById and return UserResponseDto without passwordHash', async () => {
    mockUsersRepository.findById.mockResolvedValue(sampleUser);

    const result = await service.findById(sampleUser.id);

    expect(mockUsersRepository.findById).toHaveBeenCalledWith(sampleUser.id);
    expect(result).toEqual(samplePublicUser);
    expect('passwordHash' in result).toBe(false);
    expect('password' in result).toBe(false);
  });

  it('should throw NotFoundException when findById finds no user', async () => {
    mockUsersRepository.findById.mockResolvedValue(null);

    await expect(service.findById('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should hash password, delegate create to repository, and hide passwordHash', async () => {
    mockUsersRepository.create.mockImplementation(
      (payload: { email: string; passwordHash: string | null }) =>
        Promise.resolve<User>({
          id: sampleUser.id,
          firstName: sampleUser.firstName,
          lastName: sampleUser.lastName,
          identificationNumber: sampleUser.identificationNumber,
          email: payload.email,
          phone: sampleUser.phone,
          passwordHash: payload.passwordHash,
          photoUrl: sampleUser.photoUrl,
          role: sampleUser.role,
          authProvider: sampleUser.authProvider,
          emailVerified: sampleUser.emailVerified,
          isBlocked: sampleUser.isBlocked,
          createdAt: sampleUser.createdAt,
          updatedAt: sampleUser.updatedAt,
        }),
    );

    const result = await service.create(sampleCreateDto);

    expect(mockUsersRepository.create).toHaveBeenCalledTimes(1);
    const repoArg = mockUsersRepository.create.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(repoArg['email']).toBe('ana@correo.com');
    expect('password' in repoArg).toBe(false);

    const storedHash = repoArg['passwordHash'];
    expect(typeof storedHash).toBe('string');
    const [salt, keyHex] = (storedHash as string).split(':');
    expect(salt).toBeTruthy();
    expect(keyHex).toBeTruthy();
    const expectedKey = scryptSync(sampleCreateDto.password ?? '', salt, 64);
    const actualKey = Buffer.from(keyHex, 'hex');
    expect(timingSafeEqual(expectedKey, actualKey)).toBe(true);

    expect('passwordHash' in result).toBe(false);
    expect('password' in result).toBe(false);
    expect(result.email).toBe('ana@correo.com');
  });

  it('should throw BadRequestException when local user password is missing', async () => {
    const missingPasswordDto: CreateUserDto = {
      firstName: sampleCreateDto.firstName,
      lastName: sampleCreateDto.lastName,
      identificationNumber: sampleCreateDto.identificationNumber,
      email: sampleCreateDto.email,
      phone: sampleCreateDto.phone,
      photoUrl: sampleCreateDto.photoUrl,
      role: sampleCreateDto.role,
      authProvider: 'local',
    };
    await expect(service.create(missingPasswordDto)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUsersRepository.create).not.toHaveBeenCalled();
  });

  it('should throw BadRequestException when local user password is empty', async () => {
    const emptyPasswordDto: CreateUserDto = {
      firstName: sampleCreateDto.firstName,
      lastName: sampleCreateDto.lastName,
      identificationNumber: sampleCreateDto.identificationNumber,
      email: sampleCreateDto.email,
      phone: sampleCreateDto.phone,
      password: '   ',
      photoUrl: sampleCreateDto.photoUrl,
      role: sampleCreateDto.role,
      authProvider: sampleCreateDto.authProvider,
    };
    await expect(service.create(emptyPasswordDto)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUsersRepository.create).not.toHaveBeenCalled();
  });

  it.each(['google', 'apple'] as const)(
    'should allow %s account without password and persist passwordHash as null',
    async (authProvider) => {
      mockUsersRepository.create.mockImplementation(
        (payload: {
          email: string;
          authProvider: 'google' | 'apple';
          passwordHash: string | null;
        }) =>
          Promise.resolve<User>({
            id: sampleUser.id,
            firstName: sampleUser.firstName,
            lastName: sampleUser.lastName,
            identificationNumber: sampleUser.identificationNumber,
            email: payload.email,
            phone: sampleUser.phone,
            passwordHash: payload.passwordHash,
            photoUrl: sampleUser.photoUrl,
            role: sampleUser.role,
            authProvider: payload.authProvider,
            emailVerified: sampleUser.emailVerified,
            isBlocked: sampleUser.isBlocked,
            createdAt: sampleUser.createdAt,
            updatedAt: sampleUser.updatedAt,
          }),
      );

      const oauthDto: CreateUserDto = {
        firstName: sampleCreateDto.firstName,
        lastName: sampleCreateDto.lastName,
        identificationNumber: sampleCreateDto.identificationNumber,
        email: sampleCreateDto.email,
        phone: sampleCreateDto.phone,
        photoUrl: sampleCreateDto.photoUrl,
        role: sampleCreateDto.role,
        authProvider,
      };

      const result = await service.create(oauthDto);

      expect(mockUsersRepository.create).toHaveBeenCalledTimes(1);
      const repoArg = mockUsersRepository.create.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;
      expect(repoArg['authProvider']).toBe(authProvider);
      expect(repoArg['passwordHash']).toBeNull();
      expect('password' in repoArg).toBe(false);
      expect('passwordHash' in result).toBe(false);
      expect(result.email).toBe('ana@correo.com');
    },
  );

  it('should map PostgreSQL unique violation (driverError.code 23505) to ConflictException on create', async () => {
    mockUsersRepository.create.mockRejectedValue({
      driverError: { code: '23505' },
    });

    await expect(service.create(sampleCreateDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('should normalize email, hash password, and hide passwordHash on update', async () => {
    mockUsersRepository.update.mockImplementation(
      (_id: string, payload: { email?: string; passwordHash?: string }) =>
        Promise.resolve<User>({
          id: sampleUser.id,
          firstName: sampleUser.firstName,
          lastName: sampleUser.lastName,
          identificationNumber: sampleUser.identificationNumber,
          email: payload.email ?? sampleUser.email,
          phone: sampleUser.phone,
          passwordHash: payload.passwordHash ?? sampleUser.passwordHash,
          photoUrl: sampleUser.photoUrl,
          role: sampleUser.role,
          authProvider: sampleUser.authProvider,
          emailVerified: sampleUser.emailVerified,
          isBlocked: sampleUser.isBlocked,
          createdAt: sampleUser.createdAt,
          updatedAt: sampleUser.updatedAt,
        }),
    );

    const result = await service.update(USER_ID, {
      email: '  New@Correo.COM ',
      password: 'NewStrongPassword123',
    });

    expect(mockUsersRepository.update).toHaveBeenCalledTimes(1);
    const repoArg = mockUsersRepository.update.mock.calls[0]?.[1] as Record<
      string,
      unknown
    >;
    expect(repoArg['email']).toBe('new@correo.com');
    expect('password' in repoArg).toBe(false);
    const storedHash = repoArg['passwordHash'] as string;
    const [salt, keyHex] = storedHash.split(':');
    const derived = scryptSync('NewStrongPassword123', salt, 64);
    expect(timingSafeEqual(derived, Buffer.from(keyHex, 'hex'))).toBe(true);

    expect(result.email).toBe('new@correo.com');
    expect('passwordHash' in result).toBe(false);
    expect('password' in result).toBe(false);
  });

  it('should throw NotFoundException when update finds no user', async () => {
    mockUsersRepository.update.mockResolvedValue(null);

    await expect(
      service.update(OTHER_USER_ID, { firstName: 'Missing' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw BadRequestException when update receives no fields', async () => {
    await expect(service.update(USER_ID, {})).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUsersRepository.update).not.toHaveBeenCalled();
  });

  it('should map PostgreSQL unique violation (23505) to ConflictException on update', async () => {
    mockUsersRepository.update.mockRejectedValue({
      code: '23505',
    });

    await expect(
      service.update(USER_ID, { email: 'taken@correo.com' }),
    ).rejects.toThrow(ConflictException);
  });
});

describe('UsersRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: UsersRepository;

  const sampleRow = {
    id: sampleUser.id,
    first_name: sampleUser.firstName,
    last_name: sampleUser.lastName,
    identification_number: sampleUser.identificationNumber,
    email: sampleUser.email,
    phone: sampleUser.phone,
    password_hash: sampleUser.passwordHash,
    photo_url: sampleUser.photoUrl,
    role: sampleUser.role,
    auth_provider: sampleUser.authProvider,
    email_verified: sampleUser.emailVerified,
    is_blocked: sampleUser.isBlocked,
    created_at: sampleUser.createdAt,
    updated_at: sampleUser.updatedAt,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new UsersRepository(mockDataSource);
  });

  it('should map UserRow in findByEmail and return null when missing', async () => {
    mockQuery.mockResolvedValueOnce([sampleRow]);
    const found = await repository.findByEmail(sampleUser.email);
    expect(found).toEqual(sampleUser);

    mockQuery.mockResolvedValueOnce([]);
    const missing = await repository.findByEmail('missing@correo.com');
    expect(missing).toBeNull();
  });

  it('should map UserRow in findById and return null when missing', async () => {
    mockQuery.mockResolvedValueOnce([sampleRow]);
    const found = await repository.findById(sampleUser.id);
    expect(found).toEqual(sampleUser);

    mockQuery.mockResolvedValueOnce([]);
    const missing = await repository.findById('missing-id');
    expect(missing).toBeNull();
  });

  it('should insert and map UserRow returned as tuple [rows, count] in create', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const created = await repository.create({
      firstName: sampleUser.firstName,
      lastName: sampleUser.lastName,
      identificationNumber: sampleUser.identificationNumber,
      email: sampleUser.email,
      phone: sampleUser.phone,
      passwordHash: sampleUser.passwordHash,
      photoUrl: sampleUser.photoUrl,
      role: sampleUser.role,
      authProvider: sampleUser.authProvider,
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(created).toEqual(sampleUser);
  });

  it('should update specified fields including null and map tuple [rows, count]', async () => {
    mockQuery.mockResolvedValue([
      [{ ...sampleRow, first_name: 'Ana María', phone: null }],
      1,
    ]);

    const updated = await repository.update(USER_ID, {
      firstName: 'Ana María',
      phone: null,
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('"first_name" = $1');
    expect(sql).toContain('"phone" = $2');
    expect(sql).toContain('WHERE "id" = $3');
    expect(params).toEqual(['Ana María', null, USER_ID]);
    expect(updated).toMatchObject({
      id: USER_ID,
      firstName: 'Ana María',
      phone: null,
    });
  });

  it('should return null when update affects no rows', async () => {
    mockQuery.mockResolvedValue([[], 0]);

    const updated = await repository.update(OTHER_USER_ID, {
      firstName: 'Missing',
    });

    expect(updated).toBeNull();
  });

  it('should fall back to findById when update receives no fields', async () => {
    mockQuery.mockResolvedValue([sampleRow]);

    const result = await repository.update(USER_ID, {});

    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(result).toEqual(sampleUser);
  });
});
