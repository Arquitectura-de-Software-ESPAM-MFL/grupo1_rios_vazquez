import { Test, type TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ContributionsController } from './contributions.controller.js';
import { ContributionsService } from './contributions.service.js';

describe('ContributionsController', () => {
  let controller: ContributionsController;
  const mockService = {
    create: vi.fn(),
    listByGoal: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  };

  const mockRequest = {
    user: {
      sub: 'user-1',
      email: 'correo@correo.com',
      role: 'user',
    },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContributionsController],
      providers: [
        {
          provide: ContributionsService,
          useValue: mockService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ContributionsController>(ContributionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a contribution for the authenticated user', async () => {
    const input = {
      goalId: 'goal-1',
      amount: 50,
      paymentMethod: 'transfer' as const,
    };
    const expected = { id: 'contrib-1', userId: 'user-1', ...input };
    mockService.create.mockResolvedValue(expected);

    const result = await controller.create(mockRequest, input);

    expect(mockService.create).toHaveBeenCalledWith('user-1', input);
    expect(result).toEqual(expected);
  });

  it('should approve a contribution for the goal creator', async () => {
    const expected = { id: 'contrib-1', status: 'approved' };
    mockService.approve.mockResolvedValue(expected);

    const result = await controller.approve('contrib-1', mockRequest);

    expect(mockService.approve).toHaveBeenCalledWith('contrib-1', 'user-1');
    expect(result).toEqual(expected);
  });
});
