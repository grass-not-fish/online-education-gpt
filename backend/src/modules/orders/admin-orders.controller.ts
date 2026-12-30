import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';

import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { AdminOrderQueryDto } from './dto/admin-order-query.dto';
import { OrdersService } from './orders.service';

@Controller('api/admin/orders')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
@ApiBearerAuth()
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Query() query: AdminOrderQueryDto) {
    return this.orders.listAdmin(query);
  }

  @Get(':id')
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.orders.adminDetail(id);
  }
}
