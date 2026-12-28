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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  AVATAR_IMAGE_SIZES,
  ImageProcessingService,
  MAX_IMAGE_BYTES,
} from '../../common/media/image-processing.service.js';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';
import type { UserResponseDto } from './dto/user-response.dto.js';
import {
  type ChangePasswordInput,
  changePasswordSchema,
} from './schemas/change-password.schema.js';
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
  constructor(
    private readonly usersService: UsersService,
    private readonly imageProcessingService: ImageProcessingService,
  ) {}

  @Get('me')
  getMe(@Req() req: AuthenticatedRequest): Promise<UserResponseDto> {
    return this.usersService.findById(req.user.sub);
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES },
    }),
  )
  async uploadAvatar(
    @Req() req: AuthenticatedRequest,
    @UploadedFile()
    file: { mimetype: string; size: number; buffer: Buffer } | undefined,
  ): Promise<{
    user: UserResponseDto;
    photoUrl: string;
    photoThumbnailUrl: string;
  }> {
    this.imageProcessingService.validateImageFile(file);
    const saved = await this.imageProcessingService.processAndSave(file.buffer, {
      folder: 'avatars',
      prefix: req.user.sub,
      sizes: AVATAR_IMAGE_SIZES,
    });

    const user = await this.usersService.update(req.user.sub, {
      photoUrl: saved.normalUrl,
    });

    return {
      user,
      photoUrl: saved.normalUrl,
      photoThumbnailUrl: saved.thumbnailUrl,
    };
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
        'Las cuentas OAuth externas solo pueden crearse mediante un flujo de autenticación verificado',
      );
    }
    if (body.role === 'admin' && req.user.role !== 'admin') {
      throw new ForbiddenException('Solo los administradores pueden crear usuarios administradores');
    }
    return this.usersService.create({
      ...body,
      authProvider: 'local',
    });
  }

  @Patch('me/password')
  changePassword(
    @Req() req: AuthenticatedRequest,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
  ): Promise<{ message: string }> {
    return this.usersService.changePassword(req.user.sub, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
  ): Promise<UserResponseDto> {
    if (req.user.sub !== id && req.user.role !== 'admin') {
      throw new ForbiddenException('Solo puedes actualizar tu propio perfil');
    }
    return this.usersService.update(id, body);
  }
}
