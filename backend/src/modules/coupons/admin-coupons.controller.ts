import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { CouponService } from './coupons.service';
import { CouponTemplateCreateDto, CouponTemplateUpdateDto } from './dto/coupon-template.dto';

function expectedVersion(header: string | undefined) {
  if (header === undefined) {
    throw new HttpException({ code: 'COUPON_VERSION_REQUIRED', message: '请提供 If-Match' }, 428);
  }
  const match = /^(?:"([1-9]\d*)"|([1-9]\d*))$/.exec(header.trim());
  const version = Number(match?.[1] ?? match?.[2]);
  if (!Number.isSafeInteger(version) || version > 2_147_483_647) {
    throw new HttpException({ code: 'INVALID_COUPON_VERSION', message: 'If-Match 版本无效' }, 400);
  }
  return version;
}

@Controller('/api/admin/coupon-templates')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminCouponsController {
  constructor(private readonly coupons: CouponService) {}

  @Get()
  list() {
    return this.coupons.listTemplates();
  }

  @Get(':id')
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.coupons.getTemplate(id);
  }

  @Post()
  create(@Body() input: CouponTemplateCreateDto) {
    return this.coupons.createTemplate(input);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: CouponTemplateUpdateDto,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.coupons.updateTemplate(id, input, expectedVersion(match));
  }

  @Post(':id/enable')
  enable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.coupons.setEnabled(id, true, expectedVersion(match));
  }

  @Post(':id/disable')
  disable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.coupons.setEnabled(id, false, expectedVersion(match));
  }
}
