import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { PasswordResetRepository } from "./repositories/password-reset.repository.js";
import { JwtStrategy } from "./strategies/jwt.strategy.js";
import { JwtModule } from "@nestjs/jwt";
import type { StringValue } from 'ms';
import { ConfigService } from "@nestjs/config";


@Module({
    imports: [
        UsersModule, 
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: configService.getOrThrow<string>('JWT_SECRET'),
                signOptions: {
                    expiresIn: configService.get<string>('JWT_EXPIRES_IN', '1d') as StringValue,
                },
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, JwtAuthGuard, JwtStrategy, PasswordResetRepository],
    exports: [AuthService, JwtAuthGuard, JwtModule]
})

export class AuthModule {}