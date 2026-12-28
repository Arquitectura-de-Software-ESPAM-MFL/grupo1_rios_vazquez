import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { ImageProcessingService } from '../../common/media/image-processing.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { UsersRepository } from './repositories/users.repository.js';

/**
 * Encapsulates the users feature module.
 * Registers JwtModule directly instead of importing AuthModule to avoid a circular dependency
 * (AuthModule imports UsersModule).
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<string>(
            'JWT_EXPIRES_IN',
            '1d',
          ) as StringValue,
        },
      }),
    }),
  ],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository, JwtAuthGuard, ImageProcessingService],
  exports: [UsersService],
})
export class UsersModule {}
