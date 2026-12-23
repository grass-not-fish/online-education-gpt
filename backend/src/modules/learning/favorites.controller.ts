import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import type { CurrentUser as CurrentUserValue } from '../users/domain/user.types';
import { FavoritesService } from './favorites.service';

@Controller('/api/me/favorites')
@UseGuards(AccessTokenGuard)
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: CurrentUserValue, @Query() query: PageQueryDto) {
    return this.favorites.list(user.id, query.page, query.pageSize);
  }

  @Put(':courseId')
  add(
    @CurrentUser() user: CurrentUserValue,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
  ) {
    return this.favorites.add(user.id, courseId);
  }

  @Delete(':courseId')
  remove(
    @CurrentUser() user: CurrentUserValue,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
  ) {
    return this.favorites.remove(user.id, courseId);
  }
}
