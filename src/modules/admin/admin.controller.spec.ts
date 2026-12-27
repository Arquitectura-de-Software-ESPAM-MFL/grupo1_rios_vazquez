import {
  type INestApplication,
  NotFoundException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AdminRoleGuard } from './guards/admin-role.guard.js';
import { blockUserSchema } from './schemas/block-user.schema.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';

const samplePublicUser: UserResponseDto = {
  id: USER_ID,
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  photoUrl: null,
  role: 'user',
  emailVerified: true,
  isBlocked: true,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T01:00:00Z'),
};

const sampleMetrics = {
  totalUsers: 12,
  totalGoals: 5,
  totalFriendships: 8,
  totalContributions: 23,
};

describe('AdminController', () => {
  let controller: AdminController;

  const mockAdminService = {
    setUserBlocked: vi.fn(),
    getMetrics: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: AdminService, useValue: mockAdminService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AdminRoleGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdminController>(AdminController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate setUserBlocked to AdminService', async () => {
    mockAdminService.setUserBlocked.mockResolvedValue(samplePublicUser);

    const result = await controller.setUserBlocked(USER_ID, {
      isBlocked: true,
    });

    expect(mockAdminService.setUserBlocked).toHaveBeenCalledWith(USER_ID, true);
    expect(result).toEqual(samplePublicUser);
  });

  it('should delegate getMetrics to AdminService', async () => {
    mockAdminService.getMetrics.mockResolvedValue(sampleMetrics);

    const result = await controller.getMetrics();

    expect(mockAdminService.getMetrics).toHaveBeenCalledTimes(1);
    expect(result).toEqual(sampleMetrics);
  });
});

describe('AdminController HTTP security & validation', () => {
  let app: INestApplication<App>;

  const mockAdminService = {
    setUserBlocked: vi.fn(),
    getMetrics: vi.fn(),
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
      sub: ADMIN_ID,
      email: 'admin@correo.com',
      role: 'admin',
    });

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        JwtAuthGuard,
        AdminRoleGuard,
        { provide: AdminService, useValue: mockAdminService },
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

  it('should return 401 on GET /api/admin/metrics without JWT', async () => {
    await request(app.getHttpServer()).get('/api/admin/metrics').expect(401);
  });

  it('should return 401 on PATCH /api/admin/users/:id/block with invalid JWT', async () => {
    mockJwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer invalid-token')
      .send({ isBlocked: true })
      .expect(401);
  });

  it('should return 403 on GET /api/admin/metrics for non-admin user', async () => {
    mockJwtService.verifyAsync.mockResolvedValue({
      sub: USER_ID,
      email: 'user@correo.com',
      role: 'user',
    });

    await request(app.getHttpServer())
      .get('/api/admin/metrics')
      .set('Authorization', 'Bearer user-token')
      .expect(403);

    expect(mockAdminService.getMetrics).not.toHaveBeenCalled();
  });

  it('should return 403 on PATCH /api/admin/users/:id/block for non-admin user even if role is sent in body', async () => {
    mockJwtService.verifyAsync.mockResolvedValue({
      sub: USER_ID,
      email: 'user@correo.com',
      role: 'user',
    });

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer user-token')
      .send({ isBlocked: true, role: 'admin' })
      .expect(403);

    expect(mockAdminService.setUserBlocked).not.toHaveBeenCalled();
  });

  it('should allow admin to block a user on PATCH /api/admin/users/:id/block', async () => {
    mockAdminService.setUserBlocked.mockResolvedValue(samplePublicUser);

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: true })
      .expect(200);

    expect(mockAdminService.setUserBlocked).toHaveBeenCalledWith(USER_ID, true);
    const body = response.body as Record<string, unknown>;
    expect(body['isBlocked']).toBe(true);
    expect('passwordHash' in body).toBe(false);
  });

  it('should allow admin to unblock a user on PATCH /api/admin/users/:id/block', async () => {
    mockAdminService.setUserBlocked.mockResolvedValue({
      id: samplePublicUser.id,
      firstName: samplePublicUser.firstName,
      lastName: samplePublicUser.lastName,
      identificationNumber: samplePublicUser.identificationNumber,
      email: samplePublicUser.email,
      phone: samplePublicUser.phone,
      photoUrl: samplePublicUser.photoUrl,
      role: samplePublicUser.role,
      emailVerified: samplePublicUser.emailVerified,
      isBlocked: false,
      createdAt: samplePublicUser.createdAt,
      updatedAt: samplePublicUser.updatedAt,
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: false })
      .expect(200);

    expect(mockAdminService.setUserBlocked).toHaveBeenCalledWith(USER_ID, false);
    expect((response.body as Record<string, unknown>)['isBlocked']).toBe(false);
  });

  it('should return 404 when user to block does not exist', async () => {
    mockAdminService.setUserBlocked.mockRejectedValue(
      new NotFoundException('User not found'),
    );

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: true })
      .expect(404);
  });

  it('should reject invalid body or extra properties on PATCH /api/admin/users/:id/block (400)', async () => {
    await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: 'yes' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${USER_ID}/block`)
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: true, extra: 'nope' })
      .expect(400);

    expect(mockAdminService.setUserBlocked).not.toHaveBeenCalled();
  });

  it('should return 400 when user id param is not a UUID', async () => {
    await request(app.getHttpServer())
      .patch('/api/admin/users/not-a-uuid/block')
      .set('Authorization', 'Bearer admin-token')
      .send({ isBlocked: true })
      .expect(400);
  });

  it('should allow admin to read metrics on GET /api/admin/metrics', async () => {
    mockAdminService.getMetrics.mockResolvedValue(sampleMetrics);

    const response = await request(app.getHttpServer())
      .get('/api/admin/metrics')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(response.body).toEqual(sampleMetrics);
  });
});

describe('blockUserSchema', () => {
  it('should accept boolean isBlocked and reject extra properties', () => {
    expect(blockUserSchema.safeParse({ isBlocked: true }).success).toBe(true);
    expect(blockUserSchema.safeParse({ isBlocked: false }).success).toBe(true);
    expect(blockUserSchema.safeParse({ isBlocked: 'true' }).success).toBe(
      false,
    );
    expect(
      blockUserSchema.safeParse({ isBlocked: true, role: 'admin' }).success,
    ).toBe(false);
  });
});
