import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { AuthSessionDto, PublicUserDto } from '../../common/dto/integration-response.dto';

import { OriginGuard } from '../../core/security/origin.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

function readCookie(request: FastifyRequest, name: string) {
  const cookies = request.headers.cookie?.split(';') ?? [];
  for (const cookie of cookies) {
    const [key, ...value] = cookie.trim().split('=');
    if (key === name) return value.join('=');
  }
  return undefined;
}

function client(request: FastifyRequest) {
  const userAgent = request.headers['user-agent'];
  return { ip: request.ip, ...(userAgent ? { userAgent } : {}) };
}

@Controller('/api/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Post('register')
  @ApiCreatedResponse({ type: PublicUserDto })
  async register(@Body() input: RegisterDto, @Req() request: FastifyRequest) {
    await this.enforceLimit(`register:${request.ip}`);
    return this.auth.register(input);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthSessionDto })
  async login(
    @Body() input: LoginDto,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    await this.enforceLimit(`login:${request.ip}:${input.email.trim().toLowerCase()}`);
    const result = await this.auth.login(input, client(request));
    response.header('Set-Cookie', this.auth.cookie(result.refreshToken));
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthSessionDto })
  @UseGuards(OriginGuard)
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const result = await this.auth.refresh(readCookie(request, 'refreshToken'), client(request));
    response.header('Set-Cookie', this.auth.cookie(result.refreshToken));
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  @UseGuards(OriginGuard)
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) response: FastifyReply) {
    await this.auth.logout(readCookie(request, 'refreshToken'));
    response.header('Set-Cookie', this.auth.clearCookie());
  }

  private async enforceLimit(subject: string) {
    if (!(await this.rateLimit.consume('authentication', subject))) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: '请求过于频繁' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
