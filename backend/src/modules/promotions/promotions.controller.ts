import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyInterceptor } from '../../core/idempotency/idempotency.interceptor';
import { IdempotencyService } from '../../core/idempotency/idempotency.service';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { GroupBuyService } from './group-buy.service';
import { PromotionPurchaseDto } from './promotions.dto';
import { PromotionsService } from './promotions.service';
import { SeckillService } from './seckill.service';

@Controller()
export class PromotionsController {
  constructor(
    private readonly promotions: PromotionsService,
    private readonly groups: GroupBuyService,
    private readonly seckill: SeckillService,
    private readonly idempotency: IdempotencyService,
    private readonly hashes: IdempotencyInterceptor,
    private readonly rateLimits: RateLimitService,
  ) {}

  @Get('/api/group-buys')
  groupBuys() {
    return this.promotions.listPublic('group_buy');
  }

  @Get('/api/group-buys/:id')
  groupBuy(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.promotions.detail(id, 'group_buy');
  }

  @Get('/api/seckills')
  seckills() {
    return this.promotions.listPublic('seckill');
  }

  @Get('/api/seckills/:id')
  seckillDetail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.promotions.detail(id, 'seckill');
  }

  @Post('/api/group-buys/:id/groups')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  async start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionPurchaseDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    await this.allow(user.id);
    return this.execute('groups:start', user.id, key, { id, ...input }, () =>
      this.groups.start(user.id, id, input.quoteId),
    );
  }

  @Post('/api/groups/:id/join')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  async join(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionPurchaseDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    await this.allow(user.id);
    return this.execute('groups:join', user.id, key, { id, ...input }, () =>
      this.groups.join(user.id, id, input.quoteId),
    );
  }

  @Post('/api/seckills/:id/purchase')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  async purchase(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionPurchaseDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    await this.allow(user.id);
    return this.execute('seckills:purchase', user.id, key, { id, ...input }, () =>
      this.seckill.purchase(user.id, id, input.quoteId),
    );
  }

  private execute<T>(
    scope: string,
    userId: string,
    key: string | undefined,
    body: unknown,
    work: () => Promise<T>,
  ) {
    if (!key?.trim())
      throw new HttpException(
        { code: 'IDEMPOTENCY_KEY_REQUIRED', message: '缺少 Idempotency-Key' },
        422,
      );
    return this.idempotency.execute(scope, userId, key, this.hashes.requestHash(body), work);
  }

  private async allow(userId: string) {
    if (!(await this.rateLimits.consume('highRiskCommerce', userId))) {
      throw new HttpException({ code: 'RATE_LIMITED', message: '请求过于频繁' }, 429);
    }
  }
}
