import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/guards/jwt-auth.guard.js';

/**
 * Authorization guard that restricts access to authenticated users with the `admin` role.
 */
@Injectable()
export class AdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (request.user.role !== 'admin') {
      throw new ForbiddenException('Admin role is required');
    }
    return true;
  }
}
