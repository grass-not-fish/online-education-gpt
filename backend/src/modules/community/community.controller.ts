import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { JwtService } from '../../core/security/jwt.service';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { CommunityService } from './community.service';
import { CommentDto, ReplyDto } from './dto/comment.dto';
import { CommunityPageDto, PostDto } from './dto/post.dto';

@Controller()
export class CommunityController {
  constructor(
    private readonly community: CommunityService,
    private readonly jwt: JwtService,
  ) {}

  @Get('/api/community/posts')
  list(@Query() query: CommunityPageDto, @Headers('authorization') authorization?: string) {
    return this.community.listPosts(query.page, query.pageSize, this.optionalUserId(authorization));
  }
  @Get('/api/community/posts/:id')
  detail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.community.detail(id, this.optionalUserId(authorization));
  }
  @Get('/api/me/posts')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  mine(@CurrentUser() user: AuthenticatedUser, @Query() query: CommunityPageDto) {
    return this.community.mine(user.id, query.page, query.pageSize);
  }
  @Post('/api/community/posts')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  create(@CurrentUser() user: AuthenticatedUser, @Body() input: PostDto) {
    return this.community.createPost(user.id, input);
  }
  @Delete('/api/community/posts/:id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  deletePost(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.community.deletePost(user.id, id);
  }
  @Put('/api/community/posts/:id/like')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  like(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.community.like(user.id, id);
  }
  @Delete('/api/community/posts/:id/like')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  unlike(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.community.unlike(user.id, id);
  }
  @Post('/api/community/posts/:id/comments')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  comment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: CommentDto,
  ) {
    return this.community.createComment(user.id, id, input);
  }
  @Delete('/api/community/comments/:id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  deleteComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.community.deleteComment(user.id, id);
  }
  @Post('/api/community/comments/:id/replies')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  reply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: ReplyDto,
  ) {
    return this.community.createReply(user.id, id, input);
  }
  @Delete('/api/community/replies/:id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  deleteReply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.community.deleteReply(user.id, id);
  }
  private optionalUserId(authorization?: string) {
    if (!authorization?.startsWith('Bearer ')) return undefined;
    const user = this.jwt.verifyAccessToken(authorization.slice(7));
    return user.role === 'user' ? user.id : undefined;
  }
}
