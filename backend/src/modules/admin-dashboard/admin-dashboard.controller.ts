import { Controller, Get, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { AdminDashboardService } from './admin-dashboard.service';

@Controller('/api/admin/dashboard')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}
  @Get('summary')
  summary() {
    return this.dashboard.summary();
  }

  @Get('trends')
  trends() {
    return this.dashboard.trends();
  }
}
