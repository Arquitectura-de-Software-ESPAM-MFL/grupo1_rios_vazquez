import { scryptSync, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserResponseDto } from '../users/dto/user-response.dto.js';
import type { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { AuthResponseDto } from './dto/auth-response.dto.js';
import type { LoginInput } from './schemas/login.schema.js';
import type { RegisterInput } from './schemas/register.schema.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user?.passwordHash || !this.verifyPassword(input.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User account is blocked');
    }

    const accessToken = await this.signAccessToken(user);
    return { accessToken, user: this.toUserResponse(user) };
  }

  /**
   * Registers a new local user account with role `user`.
   * Delegates password hashing (`scryptSync` in `salt:hashHex` format),
   * email normalization, and persistence to `UsersService.create()`
   * to avoid double-hashing and duplicating user creation logic.
   */
  async register(input: RegisterInput): Promise<AuthResponseDto> {
    const existing = await this.usersService.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const user = await this.usersService.create({
      firstName: input.firstName,
      lastName: input.lastName,
      identificationNumber: input.identificationNumber,
      email: input.email,
      phone: input.phone ?? null,
      password: input.password,
      photoUrl: null,
      role: 'user',
      authProvider: 'local',
    });

    const accessToken = await this.signAccessToken(user);
    return { accessToken, user };
  }

  private signAccessToken(
    user: Pick<User, 'id' | 'firstName' | 'email' | 'role'>,
  ): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      user: user.firstName,
      email: user.email,
      role: user.role,
    });
  }

  private verifyPassword(plainPassword: string, storedHash: string): boolean {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;

    const storedKey = Buffer.from(keyHex, 'hex');
    const derivedKey = scryptSync(plainPassword, salt, 64);
    if (storedKey.length !== derivedKey.length) return false;

    return timingSafeEqual(storedKey, derivedKey);
  }

  private toUserResponse(user: User): UserResponseDto {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      identificationNumber: user.identificationNumber,
      email: user.email,
      phone: user.phone,
      photoUrl: user.photoUrl,
      role: user.role,
      emailVerified: user.emailVerified,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
