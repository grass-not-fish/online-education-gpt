import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiOkResponse, ApiPropertyOptional } from '@nestjs/swagger';
import { CourseDetailDto, CoursePageDto } from '../../common/dto/integration-response.dto';

import { CourseQueryService } from './course-query.service';
import { JwtService } from '../../core/security/jwt.service';

const trimQuery = (value: unknown): unknown => (typeof value === 'string' ? value.trim() : value);

export class CourseListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => trimQuery(value))
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

@Controller()
export class CoursesController {
  constructor(
    private readonly queries: CourseQueryService,
    private readonly jwt: JwtService,
  ) {}

  @Get('api/courses')
  @ApiOkResponse({ type: CoursePageDto })
  list(@Query() query: CourseListQueryDto) {
    return this.queries.listPublished(query.keyword, query.page, query.pageSize);
  }

  @Get('api/courses/:id')
  @ApiOkResponse({ type: CourseDetailDto })
  detail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    if (authorization !== undefined && !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'INVALID_ACCESS_TOKEN', message: '登录状态无效' });
    }
    const userId =
      authorization === undefined ? null : this.jwt.verifyAccessToken(authorization.slice(7)).id;
    return this.queries.getPublished(id, userId);
  }
}
