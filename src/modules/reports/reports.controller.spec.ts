import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

const sampleTopContributor = {
  user: {
    id: USER_ID,
    firstName: 'Ana',
    lastName: 'Ríos',
    email: 'ana@correo.com',
  },
  totalAmount: 1500,
};

describe('ReportsController', () => {
  let controller: ReportsController;

  const mockService = {
    getMonthlyGoals: vi.fn(),
    getTopContributor: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [{ provide: ReportsService, useValue: mockService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportsController>(ReportsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return monthly goals from service', async () => {
    mockService.getMonthlyGoals.mockResolvedValue({ totalGoals: 10 });

    const result = await controller.getMonthlyGoals();

    expect(mockService.getMonthlyGoals).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ totalGoals: 10 });
  });

  it('should return top contributor from service', async () => {
    mockService.getTopContributor.mockResolvedValue(sampleTopContributor);

    const result = await controller.getTopContributor();

    expect(mockService.getTopContributor).toHaveBeenCalledTimes(1);
    expect(result).toEqual(sampleTopContributor);
  });
});

describe('ReportsController HTTP authentication', () => {
  let app: INestApplication<App>;

  const mockService = {
    getMonthlyGoals: vi.fn(),
    getTopContributor: vi.fn(),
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
      controllers: [ReportsController],
      providers: [
        JwtAuthGuard,
        { provide: ReportsService, useValue: mockService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should return 401 on GET /api/reports/monthly-goals without JWT', async () => {
    await request(app.getHttpServer())
      .get('/api/reports/monthly-goals')
      .expect(401);
  });

  it('should return 401 on GET /api/reports/top-contributor with invalid JWT', async () => {
    mockJwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

    await request(app.getHttpServer())
      .get('/api/reports/top-contributor')
      .set('Authorization', 'Bearer bad-token')
      .expect(401);
  });

  it('should allow authenticated user to query GET /api/reports/monthly-goals', async () => {
    mockService.getMonthlyGoals.mockResolvedValue({ totalGoals: 10 });

    const response = await request(app.getHttpServer())
      .get('/api/reports/monthly-goals')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(response.body).toEqual({ totalGoals: 10 });
  });

  it('should allow authenticated user to query GET /api/reports/top-contributor', async () => {
    mockService.getTopContributor.mockResolvedValue(sampleTopContributor);

    const response = await request(app.getHttpServer())
      .get('/api/reports/top-contributor')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(response.body).toEqual(sampleTopContributor);
    const body = response.body as { user: Record<string, unknown> };
    expect('passwordHash' in body.user).toBe(false);
  });

  it('should return controlled empty object when no approved contributions exist', async () => {
    mockService.getTopContributor.mockResolvedValue({
      user: null,
      totalAmount: 0,
    });

    const response = await request(app.getHttpServer())
      .get('/api/reports/top-contributor')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(response.body).toEqual({ user: null, totalAmount: 0 });
  });
});
