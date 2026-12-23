import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse } from '@nestjs/swagger';
import { AttemptResultDto } from '../../common/dto/integration-response.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { JwtService } from '../../core/security/jwt.service';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';
import { AttemptsService } from './attempts.service';
import { ExamsService } from './exams.service';
import { SaveAnswerDto, SubmitDto } from './exams.dto';

@Controller()
export class ExamsController {
  constructor(
    private readonly exams: ExamsService,
    private readonly attempts: AttemptsService,
    private readonly jwt: JwtService,
  ) {}
  @Get('/api/exams') list(@Headers('authorization') authorization?: string) {
    return this.exams.listPublic(this.optionalUserId(authorization));
  }
  @Get('/api/exams/:id') detail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.exams.detail(id, this.optionalUserId(authorization));
  }
  @Post('/api/exams/:id/attempts')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  start(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.attempts.start(id, user.id);
  }
  @Put('/api/attempts/:id/answers/:questionSnapshotId')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('questionSnapshotId', new ParseUUIDPipe()) questionSnapshotId: string,
    @Body() input: SaveAnswerDto,
  ) {
    return this.attempts.saveAnswer(id, user.id, questionSnapshotId, input.selectedOptionIds);
  }
  @Post('/api/attempts/:id/submit')
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: AttemptResultDto })
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SubmitDto,
  ) {
    return this.attempts.submit(id, user.id, 'manual', input.answers ?? []);
  }
  @Get('/api/me/exam-attempts')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  mine(@CurrentUser() user: AuthenticatedUser, @Query() query: PageQueryDto) {
    return this.attempts.listUser(user.id, query.page, query.pageSize);
  }
  @Get('/api/exam-attempts/:id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  result(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.attempts.userResult(id, user.id);
  }
  private optionalUserId(authorization?: string): string | undefined {
    if (!authorization) return undefined;
    if (!authorization.startsWith('Bearer ')) return undefined;
    const user = this.jwt.verifyAccessToken(authorization.slice(7));
    return user.role === 'user' ? user.id : undefined;
  }
}
