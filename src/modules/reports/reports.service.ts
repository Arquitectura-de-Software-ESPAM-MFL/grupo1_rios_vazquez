import { Injectable } from '@nestjs/common';
import type { MonthlyGoalsReportDto } from './dto/monthly-goals-report.dto.js';
import type { TopContributorReportDto } from './dto/top-contributor-report.dto.js';
import { ReportsRepository } from './repositories/reports.repository.js';

/**
 * Business logic layer for generating aggregate platform reports.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly reportsRepository: ReportsRepository) {}

  async getMonthlyGoals(): Promise<MonthlyGoalsReportDto> {
    const report = await this.reportsRepository.getMonthlyGoals();
    return {
      totalGoals: Number(report.totalGoals ?? 0),
    };
  }

  async getTopContributor(): Promise<TopContributorReportDto> {
    const report = await this.reportsRepository.getTopContributor();
    if (!report) {
      return {
        user: null,
        totalAmount: 0,
      };
    }

    return {
      user: report.user,
      totalAmount: Number(report.totalAmount),
    };
  }
}
