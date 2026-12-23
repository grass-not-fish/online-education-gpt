import {
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import type { CurrentUser as CurrentUserValue } from '../users/domain/user.types';
import { UploadResponseDto, UserImageUploadResponseDto } from './dto/upload-response.dto';
import { UploadsService } from './uploads.service';

@Controller('api')
export class UploadsController {
  constructor(
    private readonly uploads: UploadsService,
    private readonly rateLimit: RateLimitService,
    private readonly config: ConfigService,
  ) {}

  @Post('me/uploads/images')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({ type: UserImageUploadResponseDto })
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('user')
  async uploadUserImage(@CurrentUser() user: CurrentUserValue, @Req() request: FastifyRequest) {
    await this.enforceRateLimit(request, user);
    const part = await request.file();
    if (!part) throw new ForbiddenException({ code: 'FILE_REQUIRED', message: '请选择文件' });
    const record = await this.uploads.uploadImage(user, part.file, {
      originalName: part.filename,
      visibility: 'public',
      maxDimension: 4096,
    });
    return UserImageUploadResponseDto.from(record);
  }

  @Post('admin/uploads/images')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  async uploadImage(@CurrentUser() user: CurrentUserValue, @Req() request: FastifyRequest) {
    await this.enforceRateLimit(request, user);
    const part = await request.file();
    if (!part) throw new ForbiddenException({ code: 'FILE_REQUIRED', message: '请选择文件' });
    const visibilityField = part.fields.visibility;
    const firstVisibility = Array.isArray(visibilityField) ? visibilityField[0] : visibilityField;
    const visibility =
      firstVisibility?.type === 'field' && firstVisibility.value === 'public'
        ? 'public'
        : 'protected';
    return UploadResponseDto.from(
      await this.uploads.uploadImage(user, part.file, {
        originalName: part.filename,
        visibility,
      }),
    );
  }

  @Post('admin/uploads/media')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  async uploadMedia(@CurrentUser() user: CurrentUserValue, @Req() request: FastifyRequest) {
    await this.enforceRateLimit(request, user);
    const part = await request.file();
    if (!part) throw new ForbiddenException({ code: 'FILE_REQUIRED', message: '请选择文件' });
    return UploadResponseDto.from(await this.uploads.uploadMedia(user, part.file, part.filename));
  }

  @Get('admin/uploads/:id')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  getUpload(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.uploads.getAdminRecord(id);
  }

  @Get('files/:id')
  @HttpCode(HttpStatus.OK)
  async readPublic(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    if (this.config.get<string>('FILE_DELIVERY_MODE') === 'nginx') {
      const record = await this.uploads.getPublicRecord(id);
      const internalPath = record.relativePath
        .split('/')
        .map((segment) => encodeURIComponent(segment))
        .join('/');
      response.header('Content-Type', record.mimeType);
      response.header('X-Accel-Redirect', `/internal-uploads/${internalPath}`);
      return;
    }
    const opened = await this.uploads.openPublic(id);
    response.header('Content-Type', opened.mimeType);
    return new StreamableFile(opened.stream);
  }

  private async enforceRateLimit(request: FastifyRequest, user: CurrentUserValue) {
    if (!(await this.rateLimit.consume('upload', `${user.id}:${request.ip}`))) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: '请求过于频繁' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
