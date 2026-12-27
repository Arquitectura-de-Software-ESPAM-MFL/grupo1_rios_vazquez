import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { MonthlyGoalsReportDto } from './dto/monthly-goals-report.dto.js';
import type { TopContributorReportDto } from './dto/top-contributor-report.dto.js';
import { ReportsService } from './reports.service.js';

/**
 * HTTP endpoints for aggregate platform reports.
 */
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('monthly-goals')
  getMonthlyGoals(): Promise<MonthlyGoalsReportDto> {
    return this.reportsService.getMonthlyGoals();
  }

  @Get('top-contributor')
  getTopContributor(): Promise<TopContributorReportDto> {
    return this.reportsService.getTopContributor();
  }
}
