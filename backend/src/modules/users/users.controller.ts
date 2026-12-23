import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import type { CurrentUser as CurrentUserValue } from './domain/user.types';
import { PasswordDto } from '../auth/dto/password.dto';
import { ProfileDto } from './dto/profile.dto';
import { UsersService } from './users.service';
import { OverviewService } from './overview.service';
import { OverviewDto } from './dto/overview.dto';

@Controller('/api/me')
@UseGuards(AccessTokenGuard)
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly overviewService: OverviewService,
  ) {}

  @Get('overview')
  @ApiOkResponse({ type: OverviewDto })
  overview(@CurrentUser() currentUser: CurrentUserValue) {
    return this.overviewService.get(currentUser.id);
  }

  @Get()
  getMe(@CurrentUser() currentUser: CurrentUserValue) {
    return this.users.getMe(currentUser.id);
  }

  @Patch('profile')
  updateProfile(@CurrentUser() currentUser: CurrentUserValue, @Body() profile: ProfileDto) {
    return this.users.updateProfile(currentUser.id, profile);
  }

  @Post('password')
  @HttpCode(204)
  changePassword(@CurrentUser() currentUser: CurrentUserValue, @Body() input: PasswordDto) {
    return this.users.changePassword(currentUser.id, input);
  }
}
