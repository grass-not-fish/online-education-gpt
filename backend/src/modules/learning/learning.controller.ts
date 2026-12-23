import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FastifyReply } from 'fastify';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import type { CurrentUser as CurrentUserValue } from '../users/domain/user.types';
import { LearningService } from './learning.service';
import { UploadsService } from '../uploads/uploads.service';

@Controller()
@UseGuards(AccessTokenGuard)
export class LearningController {
  constructor(
    private readonly learning: LearningService,
    private readonly config: ConfigService,
    private readonly uploads: UploadsService,
  ) {}

  @Get('/api/courses/:courseId/chapters/:chapterId')
  chapterContent(
    @CurrentUser() user: CurrentUserValue,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
  ) {
    return this.learning.chapterContent(user.id, courseId, chapterId);
  }

  @Get('/api/courses/:courseId/chapters/:chapterId/media')
  async chapterMedia(
    @CurrentUser() user: CurrentUserValue,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const chapter = await this.learning.chapterContent(user.id, courseId, chapterId);
    if (!chapter.mediaFileId)
      throw new NotFoundException({ code: 'MEDIA_NOT_FOUND', message: '章节没有媒体文件' });
    const upload = await this.uploads.getProtectedRecord(chapter.mediaFileId);
    response.header('Content-Type', upload.mimeType);
    if (this.config.get<string>('FILE_DELIVERY_MODE') === 'nginx') {
      const path = upload.relativePath.split('/').map(encodeURIComponent).join('/');
      response.header('X-Accel-Redirect', `/internal-uploads/${path}`);
      return;
    }
    const opened = await this.uploads.openProtected(chapter.mediaFileId);
    return new StreamableFile(opened.stream);
  }

  @Post('/api/me/learning/:courseId/chapters/:chapterId/visit')
  visit(
    @CurrentUser() user: CurrentUserValue,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Param('chapterId', new ParseUUIDPipe()) chapterId: string,
  ) {
    return this.learning.visit(user.id, courseId, chapterId);
  }

  @Get('/api/me/learning')
  list(@CurrentUser() user: CurrentUserValue, @Query() query: PageQueryDto) {
    return this.learning.list(user.id, query.page, query.pageSize);
  }
}
