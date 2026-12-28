import { Test, type TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { GoalsController } from './goals.controller.js';
import { GoalsService } from './goals.service.js';

describe('GoalsController', () => {
  let controller: GoalsController;
  const mockGoalsService = {
    create: vi.fn(),
    joinByInviteCode: vi.fn(),
    findAllByUser: vi.fn(),
    findMembers: vi.fn(),
    findOneForUser: vi.fn(),
    update: vi.fn(),
    close: vi.fn(),
  };

  const mockRequest = {
    user: {
      sub: 'user-uuid-1',
      email: 'correo@correo.com',
      role: 'user',
    },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [GoalsController],
      providers: [
        {
          provide: GoalsService,
          useValue: mockGoalsService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GoalsController>(GoalsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a goal for the authenticated user', async () => {
    const input = {
      name: 'Regalo',
      targetAmount: 100,
      currency: 'USD' as const,
      deadline: new Date('2027-01-15T00:00:00Z'),
      status: 'open' as const,
    };
    const expected = {
      id: 'goal-1',
      userId: 'user-uuid-1',
      inviteCode: 'abc123def456',
      ...input,
    };
    mockGoalsService.create.mockResolvedValue(expected);

    const result = await controller.create(mockRequest, input);

    expect(mockGoalsService.create).toHaveBeenCalledWith('user-uuid-1', input);
    expect(result).toEqual(expected);
  });

  it('should join a goal using inviteCode', async () => {
    const expected = {
      goal: { id: 'goal-1', inviteCode: 'abc123def456' },
      member: { id: 'gm-1', goalId: 'goal-1', userId: 'user-uuid-1', role: 'member' },
    };
    mockGoalsService.joinByInviteCode.mockResolvedValue(expected);

    const result = await controller.join(mockRequest, {
      inviteCode: 'abc123def456',
    });

    expect(mockGoalsService.joinByInviteCode).toHaveBeenCalledWith(
      'user-uuid-1',
      'abc123def456',
    );
    expect(result).toEqual(expected);
  });

  it('should list members of a goal', async () => {
    const expected = [{ id: 'gm-1', userId: 'user-uuid-1', role: 'owner' }];
    mockGoalsService.findMembers.mockResolvedValue(expected);

    const result = await controller.findMembers('goal-1', mockRequest);

    expect(mockGoalsService.findMembers).toHaveBeenCalledWith(
      'goal-1',
      'user-uuid-1',
    );
    expect(result).toEqual(expected);
  });

  it('should list goals for the authenticated user', async () => {
    const expected = [{ id: 'goal-1', name: 'Regalo' }];
    mockGoalsService.findAllByUser.mockResolvedValue(expected);

    const result = await controller.findAll(mockRequest);

    expect(mockGoalsService.findAllByUser).toHaveBeenCalledWith('user-uuid-1');
    expect(result).toEqual(expected);
  });

  it('should close a goal for the authenticated user', async () => {
    const expected = { id: 'goal-1', status: 'closed' };
    mockGoalsService.close.mockResolvedValue(expected);

    const result = await controller.close('goal-1', mockRequest);

    expect(mockGoalsService.close).toHaveBeenCalledWith('goal-1', 'user-uuid-1');
    expect(result).toEqual(expected);
  });
});
