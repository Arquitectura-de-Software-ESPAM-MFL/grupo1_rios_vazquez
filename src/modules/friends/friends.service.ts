import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { FriendResponseDto } from './dto/friend-response.dto.js';
import type { Friendship } from './entities/friendship.entity.js';
import { FriendsRepository } from './repositories/friends.repository.js';
import type { CreateFriendRequestInput } from './schemas/create-friend-request.schema.js';
import type { RespondFriendRequestInput } from './schemas/respond-friend-request.schema.js';

/**
 * Business logic layer for managing friendships and friend requests.
 */
@Injectable()
export class FriendsService {
  constructor(private readonly friendsRepository: FriendsRepository) {}

  async sendRequest(
    senderId: string,
    input: CreateFriendRequestInput,
  ): Promise<FriendResponseDto> {
    if (senderId === input.receiverId) {
      throw new BadRequestException('Cannot send a friend request to yourself');
    }

    const receiverExists = await this.friendsRepository.userExists(
      input.receiverId,
    );
    if (!receiverExists) {
      throw new NotFoundException('Receiver user not found');
    }

    const existing = await this.friendsRepository.findBetweenUsers(
      senderId,
      input.receiverId,
    );
    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictException('Users are already friends');
      }
      if (existing.status === 'pending') {
        throw new ConflictException(
          'A pending friend request already exists between these users',
        );
      }
      throw new ConflictException('Friend request was previously rejected');
    }

    const created = await this.friendsRepository.createRequest(
      senderId,
      input.receiverId,
    );
    return this.toResponse(created);
  }

  async listFriends(userId: string): Promise<FriendResponseDto[]> {
    const friendships =
      await this.friendsRepository.findAcceptedByUserId(userId);
    return friendships.map((friendship) => this.toResponse(friendship));
  }

  async listPendingRequests(userId: string): Promise<FriendResponseDto[]> {
    const requests = await this.friendsRepository.findPendingByUserId(userId);
    return requests.map((request) => this.toResponse(request));
  }

  async respondToRequest(
    id: string,
    userId: string,
    input: RespondFriendRequestInput,
  ): Promise<FriendResponseDto> {
    const existing = await this.friendsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Friend request not found');
    }
    if (existing.receiverId !== userId) {
      throw new ForbiddenException(
        'Only the receiver can respond to this friend request',
      );
    }
    if (existing.status !== 'pending') {
      throw new BadRequestException(
        `Friend request is already "${existing.status}"`,
      );
    }

    const updated = await this.friendsRepository.updateStatus(id, input.status);
    if (!updated) {
      throw new NotFoundException('Friend request not found');
    }
    return this.toResponse(updated);
  }

  private toResponse(friendship: Friendship): FriendResponseDto {
    return {
      id: friendship.id,
      senderId: friendship.senderId,
      receiverId: friendship.receiverId,
      status: friendship.status,
      requestedAt: friendship.requestedAt,
      createdAt: friendship.createdAt,
      updatedAt: friendship.updatedAt,
    };
  }
}
