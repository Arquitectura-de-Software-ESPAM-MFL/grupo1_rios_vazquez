import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from './guards/jwt-auth.guard.js';
import { type LoginInput, loginSchema } from './schemas/login.schema.js';
import {
  type RegisterInput,
  registerSchema,
} from './schemas/register.schema.js';

/**
 * HTTP endpoints for authentication.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.authService.login(body);
  }

  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterInput) {
    return this.authService.register(body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@Req() req: AuthenticatedRequest) {
    return req.user;
  }
}
