import {
  type ExecutionContext,
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../src/modules/auth/guards/jwt-auth.guard.js';
import type { Goal } from '../src/modules/goals/entities/goal.entity.js';
import { GoalsController } from '../src/modules/goals/goals.controller.js';
import { GoalsService } from '../src/modules/goals/goals.service.js';
import { GoalsRepository } from '../src/modules/goals/repositories/goals.repository.js';

describe('Goals members & inviteCode (integration)', () => {
  let app: INestApplication<App>;
  let currentUserId = '22222222-2222-4222-8222-222222222222';

  const goalId = '11111111-1111-4111-8111-111111111111';
  const ownerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const sampleGoal: Goal = {
    id: goalId,
    userId: ownerId,
    name: 'Asado de fin de año',
    description: 'Para el equipo',
    imageUrl: null,
    emoji: null,
    targetAmount: 300,
    currency: 'USD',
    deadline: new Date('2027-06-01T00:00:00Z'),
    status: 'open',
    inviteCode: 'abc123def456',
    createdAt: new Date('2026-12-27T00:00:00Z'),
    updatedAt: new Date('2026-12-27T00:00:00Z'),
  };

  const mockRepository = {
    create: vi.fn(),
    findAllByUserId: vi.fn(),
    findById: vi.fn(),
    findByInviteCode: vi.fn(),
    isMember: vi.fn(),
    addMember: vi.fn(),
    findMembersByGoalId: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [GoalsController],
      providers: [
        GoalsService,
        { provide: GoalsRepository, useValue: mockRepository },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          req.user = { sub: currentUserId, email: 'user@correo.com', role: 'user' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserId = '22222222-2222-4222-8222-222222222222';
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /goals/join should join an open goal with valid inviteCode', async () => {
    const joinedAt = new Date('2026-12-28T00:00:00Z');
    mockRepository.findByInviteCode.mockResolvedValue(sampleGoal);
    mockRepository.isMember.mockResolvedValue(false);
    mockRepository.addMember.mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
      goalId,
      userId: currentUserId,
      role: 'member',
      joinedAt,
    });

    const res = await request(app.getHttpServer())
      .post('/goals/join')
      .send({ inviteCode: '  ABC123DEF456 ' })
      .expect(201);

    expect(mockRepository.findByInviteCode).toHaveBeenCalledWith('abc123def456');
    expect(res.body.goal).toMatchObject({
      id: goalId,
      inviteCode: 'abc123def456',
    });
    expect(res.body.member).toMatchObject({
      goalId,
      userId: currentUserId,
      role: 'member',
    });
  });

  it('POST /goals/join should reject too-short inviteCode with 400', async () => {
    await request(app.getHttpServer())
      .post('/goals/join')
      .send({ inviteCode: 'ab' })
      .expect(400);
  });

  it('POST /goals/join should return 409 if already a member', async () => {
    mockRepository.findByInviteCode.mockResolvedValue(sampleGoal);
    mockRepository.isMember.mockResolvedValue(true);

    await request(app.getHttpServer())
      .post('/goals/join')
      .send({ inviteCode: 'abc123def456' })
      .expect(409);
  });

  it('GET /goals/:id/members should return members for a member', async () => {
    mockRepository.findById.mockResolvedValue(sampleGoal);
    mockRepository.isMember.mockResolvedValue(true);
    mockRepository.findMembersByGoalId.mockResolvedValue([
      {
        id: '44444444-4444-4444-8444-444444444444',
        goalId,
        userId: ownerId,
        role: 'owner',
        joinedAt: new Date('2026-12-27T00:00:00Z'),
        firstName: 'Carlos',
        lastName: 'Pérez',
        email: 'carlos@correo.com',
        photoUrl: null,
      },
    ]);

    const res = await request(app.getHttpServer())
      .get(`/goals/${goalId}/members`)
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      userId: ownerId,
      role: 'owner',
      email: 'carlos@correo.com',
    });
  });

  it('GET /goals/:id/members should return 403 for an outsider', async () => {
    mockRepository.findById.mockResolvedValue(sampleGoal);
    mockRepository.isMember.mockResolvedValue(false);

    await request(app.getHttpServer())
      .get(`/goals/${goalId}/members`)
      .expect(403);
  });
});
