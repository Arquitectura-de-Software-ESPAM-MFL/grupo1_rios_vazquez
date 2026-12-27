import { Test, type TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { FriendsController } from './friends.controller.js';
import { FriendsService } from './friends.service.js';

describe('FriendsController', () => {
  let controller: FriendsController;
  const mockFriendsService = {
    listFriends: vi.fn(),
    listPendingRequests: vi.fn(),
    sendRequest: vi.fn(),
    respondToRequest: vi.fn(),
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
      controllers: [FriendsController],
      providers: [
        {
          provide: FriendsService,
          useValue: mockFriendsService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FriendsController>(FriendsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list accepted friends for the authenticated user', async () => {
    const expected = [{ id: 'friendship-1', status: 'accepted' }];
    mockFriendsService.listFriends.mockResolvedValue(expected);

    const result = await controller.listFriends(mockRequest);

    expect(mockFriendsService.listFriends).toHaveBeenCalledWith('user-1');
    expect(result).toEqual(expected);
  });

  it('should send a friend request from the authenticated user', async () => {
    const expected = { id: 'friendship-1', status: 'pending' };
    mockFriendsService.sendRequest.mockResolvedValue(expected);

    const result = await controller.sendRequest(mockRequest, {
      receiverId: 'user-2',
    });

    expect(mockFriendsService.sendRequest).toHaveBeenCalledWith('user-1', {
      receiverId: 'user-2',
    });
    expect(result).toEqual(expected);
  });
});
