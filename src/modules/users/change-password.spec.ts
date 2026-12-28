import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  type INestApplication,
  NotFoundException,
  StandardSchemaValidationPipe,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { ImageProcessingService } from '../../common/media/image-processing.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { User } from './entities/user.entity.js';
import { UsersRepository } from './repositories/users.repository.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

function hashForTest(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

const baseUser: User = {
  id: USER_ID,
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  passwordHash: hashForTest('OldPassword123'),
  photoUrl: null,
  role: 'user',
  authProvider: 'local',
  emailVerified: true,
  isBlocked: false,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T00:00:00Z'),
};

describe('UsersService.changePassword', () => {
  let service: UsersService;
  const mockRepo = {
    findById: vi.fn(),
    update: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('verifies current password, hashes new password, and updates user', async () => {
    mockRepo.findById.mockResolvedValue(baseUser);
    mockRepo.update.mockResolvedValue(baseUser);

    const result = await service.changePassword(USER_ID, {
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword456',
    });

    expect(result).toEqual({ message: 'Contraseña actualizada correctamente' });
    expect(mockRepo.update).toHaveBeenCalledTimes(1);
    const [, updatePayload] = mockRepo.update.mock.calls[0] as [
      string,
      { passwordHash: string },
    ];
    const [salt, expectedHex] = updatePayload.passwordHash.split(':');
    const derived = scryptSync('NewPassword456', salt, 64);
    expect(timingSafeEqual(derived, Buffer.from(expectedHex, 'hex'))).toBe(true);
  });

  it('throws NotFoundException when user does not exist', async () => {
    mockRepo.findById.mockResolvedValue(null);

    await expect(
      service.changePassword(USER_ID, {
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException when user has no password hash (OAuth account)', async () => {
    const oauthUser: User = {
      id: baseUser.id,
      firstName: baseUser.firstName,
      lastName: baseUser.lastName,
      identificationNumber: baseUser.identificationNumber,
      email: baseUser.email,
      phone: baseUser.phone,
      passwordHash: null,
      photoUrl: baseUser.photoUrl,
      role: baseUser.role,
      authProvider: 'google',
      emailVerified: baseUser.emailVerified,
      isBlocked: baseUser.isBlocked,
      createdAt: baseUser.createdAt,
      updatedAt: baseUser.updatedAt,
    };
    mockRepo.findById.mockResolvedValue(oauthUser);

    await expect(
      service.changePassword(USER_ID, {
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws UnauthorizedException when current password does not match', async () => {
    mockRepo.findById.mockResolvedValue(baseUser);

    await expect(
      service.changePassword(USER_ID, {
        currentPassword: 'WrongPassword',
        newPassword: 'NewPassword456',
      }),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockRepo.update).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when new password equals current password', async () => {
    mockRepo.findById.mockResolvedValue(baseUser);

    await expect(
      service.changePassword(USER_ID, {
        currentPassword: 'OldPassword123',
        newPassword: 'OldPassword123',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockRepo.update).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/users/me/password', () => {
  let app: INestApplication<App>;
  const mockUsersService = {
    changePassword: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        JwtAuthGuard,
        { provide: UsersService, useValue: mockUsersService },
        {
          provide: ImageProcessingService,
          useValue: { validateImageFile: vi.fn(), processAndSave: vi.fn() },
        },
        {
          provide: JwtService,
          useValue: {
            verifyAsync: vi.fn().mockResolvedValue({
              sub: USER_ID,
              email: 'ana@correo.com',
              role: 'user',
            }),
          },
        },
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

  it('routes PATCH /api/users/me/password to UsersService.changePassword', async () => {
    mockUsersService.changePassword.mockResolvedValue({
      message: 'Contraseña actualizada correctamente',
    });

    const response = await request(app.getHttpServer())
      .patch('/api/users/me/password')
      .set('Authorization', 'Bearer valid-token')
      .send({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
      })
      .expect(200);

    expect(response.body).toEqual({
      message: 'Contraseña actualizada correctamente',
    });
    expect(mockUsersService.changePassword).toHaveBeenCalledWith(USER_ID, {
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword456',
    });
  });

  it('rejects short newPassword with 400', async () => {
    await request(app.getHttpServer())
      .patch('/api/users/me/password')
      .set('Authorization', 'Bearer valid-token')
      .send({
        currentPassword: 'OldPassword123',
        newPassword: 'short',
      })
      .expect(400);

    expect(mockUsersService.changePassword).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer())
      .patch('/api/users/me/password')
      .send({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
      })
      .expect(401);
  });
});
