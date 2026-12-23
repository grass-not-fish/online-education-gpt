import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  Optional,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { ApiErrorDto } from '../../common/dto/api-error.dto';
import { AdminCourseDto, AdminCoursePageDto } from '../../common/dto/integration-response.dto';
import type { FastifyReply } from 'fastify';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUser as AuthenticatedUser } from '../users/domain/user.types';

import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { AdminCourseRateLimitGuard } from './admin-course-rate-limit.guard';
import { CoursesService } from './courses.service';
import { CourseListQueryDto } from './courses.controller';
import { ChapterCreateDto, ChapterMoveDto, ChapterUpdateDto } from './dto/chapter.dto';
import { CourseCreateDto } from './dto/course-create.dto';
import { CourseTypeDto, CourseUpdateDto } from './dto/course-update.dto';
import { IdempotencyService } from '../../core/idempotency/idempotency.service';
import { IdempotencyInterceptor } from '../../core/idempotency/idempotency.interceptor';

function expectedVersion(header: string | undefined) {
  if (header === undefined) {
    throw new HttpException({ code: 'COURSE_VERSION_REQUIRED', message: '请提供 If-Match' }, 428);
  }
  const match = /^(?:"([1-9]\d*)"|([1-9]\d*))$/.exec(header.trim());
  const version = Number(match?.[1] ?? match?.[2]);
  if (!Number.isSafeInteger(version) || version > 2147483647) {
    throw new HttpException({ code: 'INVALID_COURSE_VERSION', message: 'If-Match 版本无效' }, 400);
  }
  return version;
}

@Controller('api/admin/courses')
@UseGuards(AccessTokenGuard, RolesGuard, AdminCourseRateLimitGuard)
@Roles('admin')
@ApiBearerAuth()
export class AdminCoursesController {
  constructor(
    private readonly courses: CoursesService,
    @Optional() private readonly idempotency?: IdempotencyService,
    @Optional() private readonly hashes?: IdempotencyInterceptor,
  ) {}

  @Get()
  @ApiOkResponse({ type: AdminCoursePageDto })
  list(@Query() query: CourseListQueryDto) {
    return this.courses.listAdmin(query.keyword, query.page, query.pageSize);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminCourseDto })
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.courses.getAdmin(id);
  }

  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  create(
    @Body() input: CourseCreateDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    if (!this.idempotency || !this.hashes) return this.courses.create(input);
    if (!key?.trim())
      throw new HttpException(
        { code: 'IDEMPOTENCY_KEY_REQUIRED', message: '缺少 Idempotency-Key' },
        422,
      );
    return this.idempotency.execute(
      'admin:courses:create',
      actor.id,
      key,
      this.hashes.requestHash(input),
      () => this.courses.create(input),
    );
  }

  @Patch(':id')
  @ApiOkResponse({ type: AdminCourseDto })
  @ApiHeader({ name: 'If-Match', required: true, description: 'Current course version' })
  @ApiResponse({ status: 428, description: 'If-Match header required', type: ApiErrorDto })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: CourseUpdateDto,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.courses.update(id, input, expectedVersion(match));
  }

  @Post(':id/type')
  @ApiHeader({ name: 'If-Match', required: true })
  changeType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: CourseTypeDto,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.courses.changeType(id, input, expectedVersion(match));
  }

  @Post(':id/publish')
  @ApiHeader({ name: 'If-Match', required: true })
  publish(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('if-match') match: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.courses.publish(id, expectedVersion(match), actor.id);
  }

  @Post(':id/offline')
  @ApiHeader({ name: 'If-Match', required: true })
  offline(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('if-match') match: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.courses.offline(id, expectedVersion(match), actor.id);
  }

  @Post(':id/chapters')
  @ApiHeader({ name: 'If-Match', required: true })
  addChapter(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: ChapterCreateDto,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.courses.addChapter(id, input, expectedVersion(match));
  }

  @Patch(':id/chapters/:chapterId')
  @ApiHeader({ name: 'If-Match', required: true })
  updateChapter(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
    @Body() input: ChapterUpdateDto,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.courses.updateChapter(id, chapterId, input, expectedVersion(match));
  }

  @Delete(':id/chapters/:chapterId')
  @ApiHeader({ name: 'If-Match', required: true })
  deleteChapter(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
    @Headers('if-match') match: string | undefined,
  ) {
    return this.courses.archiveChapter(id, chapterId, expectedVersion(match));
  }

  @Post(':id/chapters/:chapterId/moves')
  @ApiHeader({ name: 'If-Match', required: true })
  async moveChapter(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
    @Body() input: ChapterMoveDto,
    @Headers('if-match') match: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.courses.moveChapter(id, chapterId, input, expectedVersion(match));
    reply.header('ETag', '"' + result.version + '"');
    return result.directory;
  }
}
