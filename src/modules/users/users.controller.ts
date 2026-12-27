import {
  Body,
  Controller,
  ForbiddenException,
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
import type { UserResponseDto } from './dto/user-response.dto.js';
import {
  type CreateUserInput,
  createUserSchema,
} from './schemas/create-user.schema.js';
import {
  type UpdateUserInput,
  updateUserSchema,
} from './schemas/update-user.schema.js';
import { UsersService } from './users.service.js';

/**
 * HTTP endpoints for user management.
 */
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@Req() req: AuthenticatedRequest): Promise<UserResponseDto> {
    return this.usersService.findById(req.user.sub);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.usersService.findById(id);
  }

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: createUserSchema }) body: CreateUserInput,
  ): Promise<UserResponseDto> {
    if (body.authProvider !== 'local') {
      throw new ForbiddenException(
        'External OAuth accounts can only be created through a verified authentication flow',
      );
    }
    if (body.role === 'admin' && req.user.role !== 'admin') {
      throw new ForbiddenException('Only administrators can create admin users');
    }
    return this.usersService.create({
      ...body,
      authProvider: 'local',
    });
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
  ): Promise<UserResponseDto> {
    if (req.user.sub !== id && req.user.role !== 'admin') {
      throw new ForbiddenException('You can only update your own profile');
    }
    return this.usersService.update(id, body);
  }
}
