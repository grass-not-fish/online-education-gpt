import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader } from '@nestjs/swagger';
import { OrderResponseDto, QuoteResponseDto } from '../../common/dto/integration-response.dto';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { IdempotencyInterceptor } from '../../core/idempotency/idempotency.interceptor';
import { IdempotencyService } from '../../core/idempotency/idempotency.service';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { QuoteDto } from './dto/quote.dto';
import { OrdersService } from './orders.service';

@Controller()
@UseGuards(AccessTokenGuard)
@ApiBearerAuth()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly idempotency: IdempotencyService,
    private readonly hashes: IdempotencyInterceptor,
    private readonly rateLimits: RateLimitService,
  ) {}

  @Post('/api/orders/quotes')
  @ApiCreatedResponse({ type: QuoteResponseDto })
  async quote(@CurrentUser() user: AuthenticatedUser, @Body() input: QuoteDto) {
    await this.allow(user.id);
    return this.orders.quote(user.id, input);
  }

  @Post('/api/orders')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: OrderResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CreateOrderDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    await this.allow(user.id);
    return this.idempotency.execute(
      'orders:create',
      user.id,
      this.requireKey(key),
      this.hashes.requestHash(input),
      () => this.orders.create(user.id, input.quoteId),
    );
  }

  @Post('/api/payments/:id/simulate')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: OrderResponseDto })
  async pay(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    await this.allow(user.id);
    return this.idempotency.execute(
      'payments:simulate',
      user.id,
      this.requireKey(key),
      this.hashes.requestHash({ id }),
      () => this.orders.simulatePayment(user.id, id),
    );
  }

  @Get('/api/me/orders')
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PageQueryDto) {
    return this.orders.listMine(user.id, query.page, query.pageSize);
  }

  private async allow(userId: string) {
    if (!(await this.rateLimits.consume('highRiskCommerce', userId))) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: '请求过于频繁' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private requireKey(key: string | undefined) {
    if (!key?.trim()) {
      throw new HttpException(
        { code: 'IDEMPOTENCY_KEY_REQUIRED', message: '缺少 Idempotency-Key' },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return key;
  }
}
