import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { JwtService, type AuthOptions } from '../../core/security/jwt.service';
import { PasswordService } from '../../core/security/password.service';
import { UsersRepository, type StoredUser } from '../users/users.repository';
import type { PublicUser } from '../users/domain/user.types';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { SessionRepository, type NewSession } from './session.repository';

export interface RequestClient {
  ip: string;
  userAgent?: string;
}

export interface AuthenticationResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

function publicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    avatarFileId: user.avatarFileId,
    gender: user.gender,
    role: user.role,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    @Inject('AUTH_OPTIONS') private readonly options: AuthOptions,
  ) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictException({ code: 'EMAIL_IN_USE', message: '邮箱已被注册' });
    }
    const user = await this.users.create({
      email,
      passwordHash: await this.passwords.hash(input.password),
      nickname: input.nickname.trim(),
      avatarFileId: null,
      gender: 'undisclosed',
      role: 'user',
      status: 'active',
    });
    return publicUser(user);
  }

  async login(input: LoginDto, client: RequestClient): Promise<AuthenticationResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    const valid = user ? await this.passwords.verify(user.passwordHash, input.password) : false;
    if (!user || !valid || user.status !== 'active') {
      if (!user) await this.passwords.hash(input.password);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: '邮箱或密码错误',
      });
    }
    const familyId = randomUUID();
    const issued = this.issueRefreshSession(user.id, familyId, client);
    await this.sessions.createSession(issued.session);
    return {
      accessToken: this.jwt.signAccessToken({ id: user.id, role: user.role }),
      refreshToken: issued.token,
      user: publicUser(user),
    };
  }

  async refresh(token: string | undefined, client: RequestClient): Promise<AuthenticationResult> {
    const parsed = this.parseRefreshToken(token);
    if (!parsed) this.invalidRefresh();
    const issued = this.issueRefreshSession('', parsed.familyId, client);
    const replacement = {
      id: issued.session.id,
      familyId: issued.session.familyId,
      refreshTokenHash: issued.session.refreshTokenHash,
      expiresAt: issued.session.expiresAt,
      clientSummary: issued.session.clientSummary,
    };
    const rotation = await this.sessions.rotateSession({
      sessionId: parsed.sessionId,
      presentedHash: this.hashRefreshSecret(parsed.secret),
      replacement,
    });
    if (rotation.status !== 'rotated') this.invalidRefresh();

    const user = await this.users.findById(rotation.userId);
    if (!user || user.status !== 'active') this.invalidRefresh();
    return {
      accessToken: this.jwt.signAccessToken({ id: user.id, role: user.role }),
      refreshToken: issued.token,
      user: publicUser(user),
    };
  }

  async logout(token: string | undefined) {
    const parsed = this.parseRefreshToken(token, false);
    if (!parsed) return;
    await this.sessions.revokeByToken(parsed.sessionId, this.hashRefreshSecret(parsed.secret));
  }

  cookie(refreshToken: string) {
    const secure = this.options.nodeEnvironment === 'production' ? '; Secure' : '';
    return `refreshToken=${encodeURIComponent(refreshToken)}; Max-Age=${this.options.refreshTokenTtlSeconds}; Path=/api/auth; HttpOnly; SameSite=Lax${secure}`;
  }

  clearCookie() {
    const secure = this.options.nodeEnvironment === 'production' ? '; Secure' : '';
    return `refreshToken=; Max-Age=0; Path=/api/auth; HttpOnly; SameSite=Lax${secure}`;
  }

  private issueRefreshSession(userId: string, familyId: string, client: RequestClient) {
    const id = randomUUID();
    const secret = randomBytes(32).toString('base64url');
    const token = `${id}.${familyId}.${secret}`;
    const session: NewSession = {
      id,
      userId,
      familyId,
      refreshTokenHash: this.hashRefreshSecret(secret),
      expiresAt: new Date(Date.now() + this.options.refreshTokenTtlSeconds * 1000),
      clientSummary: [client.ip, client.userAgent].filter(Boolean).join(' ').slice(0, 255) || null,
    };
    return { token, session };
  }

  private parseRefreshToken(token: string | undefined, required = true) {
    const decoded = token ? decodeURIComponent(token) : '';
    const [sessionId, familyId, secret, extra] = decoded.split('.');
    const valid =
      !extra &&
      /^[0-9a-f-]{36}$/i.test(sessionId ?? '') &&
      /^[0-9a-f-]{36}$/i.test(familyId ?? '') &&
      Boolean(secret);
    if (!valid) {
      if (required) this.invalidRefresh();
      return null;
    }
    return { sessionId: sessionId!, familyId: familyId!, secret: secret! };
  }

  private hashRefreshSecret(secret: string) {
    return createHash('sha256').update(secret).digest('hex');
  }

  private invalidRefresh(): never {
    throw new UnauthorizedException({ code: 'INVALID_REFRESH_TOKEN', message: '会话已失效' });
  }
}
