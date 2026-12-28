import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import type { AdminMetricsResponseDto } from './dto/admin-metrics-response.dto.js';
import { AdminRepository } from './repositories/admin.repository.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVALID_TEXT_REPRESENTATION_CODE = '22P02';

function getPostgresErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }
  if (
    'driverError' in error &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    'code' in error.driverError &&
    typeof error.driverError.code === 'string'
  ) {
    return error.driverError.code;
  }
  return undefined;
}

/**
 * Business logic layer for administrative operations.
 */
@Injectable()
export class AdminService {
  constructor(private readonly adminRepository: AdminRepository) {}

  async setUserBlocked(
    userId: string,
    isBlocked: boolean,
  ): Promise<UserResponseDto> {
    if (!UUID_REGEX.test(userId)) {
      throw new BadRequestException('Formato de ID de usuario inválido');
    }

    try {
      const updated = await this.adminRepository.setUserBlocked(
        userId,
        isBlocked,
      );
      if (!updated) {
        throw new NotFoundException('Usuario no encontrado');
      }
      return updated;
    } catch (error: unknown) {
      if (getPostgresErrorCode(error) === INVALID_TEXT_REPRESENTATION_CODE) {
        throw new BadRequestException('Formato de ID de usuario inválido');
      }
      throw error;
    }
  }

  async getMetrics(): Promise<AdminMetricsResponseDto> {
    return this.adminRepository.getMetrics();
  }
}
