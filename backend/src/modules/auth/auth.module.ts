import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { type AuthOptions, JwtService } from '../../core/security/jwt.service';
import { OriginGuard } from '../../core/security/origin.guard';
import { PasswordService } from '../../core/security/password.service';
import { RateLimitModule } from '../../core/security/rate-limit.module';
import { RolesGuard } from '../../core/security/roles.guard';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionRepository } from './session.repository';

@Module({
  imports: [RateLimitModule, forwardRef(() => UsersModule)],
  controllers: [AuthController],
  providers: [
    {
      provide: 'AUTH_OPTIONS',
      inject: [ConfigService],
      useFactory: (config: ConfigService): AuthOptions => ({
        jwtSecret: config.getOrThrow<string>('JWT_SECRET'),
        accessTokenTtlSeconds: 15 * 60,
        refreshTokenTtlSeconds: 30 * 24 * 60 * 60,
        nodeEnvironment: config.getOrThrow<AuthOptions['nodeEnvironment']>('NODE_ENV'),
        ...(config.get<string>('CORS_ORIGIN')
          ? { corsOrigin: config.getOrThrow<string>('CORS_ORIGIN') }
          : {}),
      }),
    },
    AuthService,
    SessionRepository,
    PasswordService,
    JwtService,
    AccessTokenGuard,
    RolesGuard,
    OriginGuard,
  ],
  exports: [
    SessionRepository,
    PasswordService,
    JwtService,
    AccessTokenGuard,
    RolesGuard,
    OriginGuard,
  ],
})
export class AuthModule {}
