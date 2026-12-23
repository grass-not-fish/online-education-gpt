import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import type { CurrentUser } from '../../modules/users/domain/user.types';
import { JwtService } from './jwt.service';

export type AuthenticatedRequest = FastifyRequest & { user: CurrentUser };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: '请先登录' });
    }
    request.user = this.jwt.verifyAccessToken(authorization.slice(7));
    return true;
  }
}
