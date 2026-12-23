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
import { ApiHeader } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { IdempotencyInterceptor } from '../../core/idempotency/idempotency.interceptor';
import { IdempotencyService } from '../../core/idempotency/idempotency.service';
import { JwtService } from '../../core/security/jwt.service';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { CouponService } from './coupons.service';
import {
  ClaimCouponDto,
  CouponCourseQueryDto,
  EmptyCouponQueryDto,
} from './dto/coupon-template.dto';

@Controller()
export class CouponsController {
  constructor(
    private readonly coupons: CouponService,
    private readonly jwt: JwtService,
    private readonly idempotency: IdempotencyService,
    private readonly hashes: IdempotencyInterceptor,
  ) {}

  @Get('/api/courses/:id/claimable-coupons')
  claimable(
    @Param('id', new ParseUUIDPipe()) courseId: string,
    @Query() _query: EmptyCouponQueryDto,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.coupons.listClaimableForCourse(courseId, this.optionalUserId(authorization));
  }

  @Post('/api/me/coupons')
  @UseGuards(AccessTokenGuard)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  claim(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: ClaimCouponDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    if (!key || key.length > 128)
      throw new HttpException(
        {
          code: 'IDEMPOTENCY_KEY_REQUIRED',
          message: '缺少有效的 Idempotency-Key',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    return this.idempotency.execute(
      'coupons:claim',
      user.id,
      key,
      this.hashes.requestHash(input),
      () => this.coupons.claim(user.id, input.templateId),
    );
  }

  @Get('/api/me/coupons')
  @UseGuards(AccessTokenGuard)
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PageQueryDto) {
    return this.coupons.listUserCoupons(user.id, query.page, query.pageSize);
  }

  @Get('/api/orders/usable-coupons')
  @UseGuards(AccessTokenGuard)
  usable(@CurrentUser() user: AuthenticatedUser, @Query() query: CouponCourseQueryDto) {
    return this.coupons.listUsableForCourse(user.id, query.courseId);
  }

  private optionalUserId(authorization: string | undefined) {
    if (!authorization?.startsWith('Bearer ')) return null;
    return this.jwt.verifyAccessToken(authorization.slice(7)).id;
  }
}
