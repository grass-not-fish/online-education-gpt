import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';

@Injectable()
export class IdempotencyInterceptor {
  requestHash(body: unknown) {
    return createHash('sha256').update(JSON.stringify(body)).digest('hex');
  }
}
