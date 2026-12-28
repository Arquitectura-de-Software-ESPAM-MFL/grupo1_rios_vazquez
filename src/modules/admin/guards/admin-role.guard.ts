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
      throw new UnauthorizedException('Se requiere autenticación');
    }
    if (request.user.role !== 'admin') {
      throw new ForbiddenException('Se requiere rol de administrador');
    }
    return true;
  }
}
