import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AdminRoleGuard } from './guards/admin-role.guard.js';
import { AdminRepository } from './repositories/admin.repository.js';

/**
 * Encapsulates administrative endpoints and metrics.
 */
@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [AdminService, AdminRepository, AdminRoleGuard],
  exports: [AdminService],
})
export class AdminModule {}
