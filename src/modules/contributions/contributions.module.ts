import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ContributionsController } from './contributions.controller.js';
import { ContributionsService } from './contributions.service.js';
import { ContributionsRepository } from './repositories/contributions.repository.js';

/**
 * Encapsulates the contributions feature module.
 */
@Module({
  imports: [AuthModule],
  controllers: [ContributionsController],
  providers: [ContributionsService, ContributionsRepository],
  exports: [ContributionsService],
})
export class ContributionsModule {}
