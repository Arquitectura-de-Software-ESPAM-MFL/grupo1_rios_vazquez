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
      throw new BadRequestException('No puedes enviarte una solicitud de amistad a ti mismo');
    }

    const receiverExists = await this.friendsRepository.userExists(
      input.receiverId,
    );
    if (!receiverExists) {
      throw new NotFoundException('Usuario destinatario no encontrado');
    }

    const existing = await this.friendsRepository.findBetweenUsers(
      senderId,
      input.receiverId,
    );
    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictException('Los usuarios ya son amigos');
      }
      if (existing.status === 'pending') {
        throw new ConflictException(
          'Ya existe una solicitud de amistad pendiente entre estos usuarios',
        );
      }
      throw new ConflictException('La solicitud de amistad fue rechazada anteriormente');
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
      throw new NotFoundException('Solicitud de amistad no encontrada');
    }
    if (existing.receiverId !== userId) {
      throw new ForbiddenException(
        'Solo el destinatario puede responder a esta solicitud de amistad',
      );
    }
    if (existing.status !== 'pending') {
      throw new BadRequestException(
        `La solicitud de amistad ya está en estado "${existing.status}"`,
      );
    }

    const updated = await this.friendsRepository.updateStatus(id, input.status);
    if (!updated) {
      throw new NotFoundException('Solicitud de amistad no encontrada');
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
