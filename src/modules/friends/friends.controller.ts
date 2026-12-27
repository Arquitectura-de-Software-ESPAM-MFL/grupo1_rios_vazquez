import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';
import { FriendsService } from './friends.service.js';
import {
  type CreateFriendRequestInput,
  createFriendRequestSchema,
} from './schemas/create-friend-request.schema.js';
import {
  type RespondFriendRequestInput,
  respondFriendRequestSchema,
} from './schemas/respond-friend-request.schema.js';

/**
 * HTTP endpoints for friend requests and friendships.
 */
@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  listFriends(@Req() req: AuthenticatedRequest) {
    return this.friendsService.listFriends(req.user.sub);
  }

  @Get('requests')
  listPendingRequests(@Req() req: AuthenticatedRequest) {
    return this.friendsService.listPendingRequests(req.user.sub);
  }

  @Post('request')
  sendRequest(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: createFriendRequestSchema }) body: CreateFriendRequestInput,
  ) {
    return this.friendsService.sendRequest(req.user.sub, body);
  }

  @Patch('requests/:id')
  respondToRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body({ schema: respondFriendRequestSchema })
    body: RespondFriendRequestInput,
  ) {
    return this.friendsService.respondToRequest(id, req.user.sub, body);
  }
}
