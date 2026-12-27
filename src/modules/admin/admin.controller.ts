import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import { AdminService } from './admin.service.js';
import type { AdminMetricsResponseDto } from './dto/admin-metrics-response.dto.js';
import { AdminRoleGuard } from './guards/admin-role.guard.js';
import {
  type BlockUserInput,
  blockUserSchema,
} from './schemas/block-user.schema.js';

/**
 * HTTP endpoints reserved for administrators.
 */
@UseGuards(JwtAuthGuard, AdminRoleGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Patch('users/:id/block')
  setUserBlocked(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: blockUserSchema }) body: BlockUserInput,
  ): Promise<UserResponseDto> {
    return this.adminService.setUserBlocked(id, body.isBlocked);
  }

  @Get('metrics')
  getMetrics(): Promise<AdminMetricsResponseDto> {
    return this.adminService.getMetrics();
  }
}
