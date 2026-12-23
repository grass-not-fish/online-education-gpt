import {
  Body,
  Controller,
  Get,
  HttpException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { PromotionInputDto, PromotionUpdateDto, PromotionVersionDto } from './promotions.dto';
import { PromotionsService } from './promotions.service';

@Controller('/api/admin/promotions')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminPromotionsController {
  constructor(
    private readonly promotions: PromotionsService,
    private readonly rateLimits: RateLimitService,
  ) {}

  @Get()
  list() {
    return this.promotions.listAdmin();
  }

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() input: PromotionInputDto) {
    await this.allow(user.id);
    return this.promotions.create(input);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionUpdateDto,
  ) {
    await this.allow(user.id);
    return this.promotions.update(id, input);
  }

  @Post(':id/downlist')
  async downlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionVersionDto,
  ) {
    await this.allow(user.id);
    return this.promotions.setVisibility(id, input.version, 'downlisted');
  }

  @Post(':id/publish')
  async publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionVersionDto,
  ) {
    await this.allow(user.id);
    return this.promotions.setVisibility(id, input.version, 'published');
  }

  @Post(':id/cancel')
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: PromotionVersionDto,
  ) {
    await this.allow(user.id);
    return this.promotions.cancel(id, input.version);
  }

  private async allow(userId: string) {
    if (!(await this.rateLimits.consume('adminWrite', userId))) {
      throw new HttpException({ code: 'RATE_LIMITED', message: '请求过于频繁' }, 429);
    }
  }
}
