import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import type { AuthOptions } from './jwt.service';

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject('AUTH_OPTIONS') private readonly options: AuthOptions) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const origin = request.headers.origin;
    const referer = request.headers.referer;
    const requestOrigin = origin ?? (referer ? new URL(referer).origin : undefined);
    const allowed = this.options.corsOrigin ? new URL(this.options.corsOrigin) : null;
    const actual = requestOrigin ? new URL(requestOrigin) : null;
    const localAlias =
      this.options.nodeEnvironment !== 'production' &&
      allowed?.protocol === actual?.protocol &&
      allowed?.port === actual?.port &&
      ((allowed?.hostname === 'localhost' && actual?.hostname === '127.0.0.1') ||
        (allowed?.hostname === '127.0.0.1' && actual?.hostname === 'localhost'));
    if (!allowed || !actual || (actual.origin !== allowed.origin && !localAlias)) {
      throw new ForbiddenException({ code: 'INVALID_ORIGIN', message: '请求来源无效' });
    }
    return true;
  }
}
