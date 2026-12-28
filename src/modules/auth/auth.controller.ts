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
import {
  type ForgotPasswordInput,
  forgotPasswordSchema,
} from './schemas/forgot-password.schema.js';
import { type LoginInput, loginSchema } from './schemas/login.schema.js';
import {
  type RegisterInput,
  registerSchema,
} from './schemas/register.schema.js';
import {
  type ResendVerificationInput,
  resendVerificationSchema,
} from './schemas/resend-verification.schema.js';
import {
  type ResetPasswordInput,
  resetPasswordSchema,
} from './schemas/reset-password.schema.js';
import {
  type VerifyEmailInput,
  verifyEmailSchema,
} from './schemas/verify-email.schema.js';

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

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body({ schema: verifyEmailSchema }) body: VerifyEmailInput) {
    return this.authService.verifyEmail(body);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  resendVerification(
    @Body({ schema: resendVerificationSchema }) body: ResendVerificationInput,
  ) {
    return this.authService.resendVerificationEmail(body);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordInput) {
    return this.authService.forgotPassword(body);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body({ schema: resetPasswordSchema }) body: ResetPasswordInput) {
    return this.authService.resetPassword(body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@Req() req: AuthenticatedRequest) {
    return req.user;
  }
}
