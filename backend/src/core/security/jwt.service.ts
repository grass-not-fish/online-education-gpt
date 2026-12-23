import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';

import type { CurrentUser, UserRole } from '../../modules/users/domain/user.types';

export interface AuthOptions {
  jwtSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  nodeEnvironment: 'development' | 'test' | 'production';
  corsOrigin?: string;
}

interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

@Injectable()
export class JwtService {
  constructor(@Inject('AUTH_OPTIONS') private readonly options: AuthOptions) {}

  signAccessToken(user: CurrentUser) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'HS256', typ: 'JWT' });
    const payload = encode({
      sub: user.id,
      role: user.role,
      iat: issuedAt,
      exp: issuedAt + this.options.accessTokenTtlSeconds,
    } satisfies AccessTokenPayload);
    const data = `${header}.${payload}`;
    return `${data}.${this.signature(data)}`;
  }

  verifyAccessToken(token: string): CurrentUser {
    const [header, payload, signature, extra] = token.split('.');
    if (!header || !payload || !signature || extra) this.invalid();
    const expected = Buffer.from(this.signature(`${header}.${payload}`), 'base64url');
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) this.invalid();
    try {
      const decoded = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      ) as Partial<AccessTokenPayload>;
      if (
        typeof decoded.sub !== 'string' ||
        (decoded.role !== 'user' && decoded.role !== 'admin') ||
        typeof decoded.exp !== 'number' ||
        decoded.exp <= Math.floor(Date.now() / 1000)
      ) {
        this.invalid();
      }
      return { id: decoded.sub, role: decoded.role };
    } catch {
      return this.invalid();
    }
  }

  private signature(data: string) {
    return createHmac('sha256', this.options.jwtSecret).update(data).digest('base64url');
  }

  private invalid(): never {
    throw new UnauthorizedException({ code: 'INVALID_ACCESS_TOKEN', message: '登录状态无效' });
  }
}
