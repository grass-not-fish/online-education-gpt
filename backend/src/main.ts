import { HttpStatus, UnprocessableEntityException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import multipart from '@fastify/multipart';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { SwaggerModule } from '@nestjs/swagger';
import type { ValidationError } from 'class-validator';

import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/filters/api-exception.filter';
import { createApiDocument } from './common/openapi';
import { ServerTimeInterceptor } from './common/interceptors/server-time.interceptor';
import { PinoLogger } from './core/logging/logging.module';

function collectFieldErrors(errors: ValidationError[], parent = ''): Record<string, string> {
  return Object.fromEntries(
    errors.flatMap((error) => {
      const field = parent ? `${parent}.${error.property}` : error.property;
      const firstConstraint = error.constraints ? Object.values(error.constraints)[0] : undefined;
      const own: Array<[string, string]> = firstConstraint ? [[field, firstConstraint]] : [];
      return [...own, ...Object.entries(collectFieldErrors(error.children ?? [], field))];
    }),
  );
}

export function configureApplication(app: NestFastifyApplication) {
  void app.register(multipart, {
    limits: { files: 1, fileSize: 1024 * 1024 * 1024 + 1, fields: 10 },
  });
  app.useLogger(app.get(PinoLogger));
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new ServerTimeInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      exceptionFactory: (errors) =>
        new UnprocessableEntityException({
          code: 'VALIDATION_FAILED',
          message: '请求字段校验失败',
          fieldErrors: collectFieldErrors(errors),
        }),
    }),
  );

  const config = app.get(ConfigService);
  const corsOrigin = config.get<string>('CORS_ORIGIN');
  if (corsOrigin)
    app.enableCors({
      origin: corsOrigin,
      credentials: true,
      exposedHeaders: ['ETag', 'X-Server-Time'],
    });

  if (config.get<string>('NODE_ENV') === 'development') {
    SwaggerModule.setup('api/docs', app, createApiDocument(app));
  }
}

export async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ requestIdHeader: 'x-request-id' }),
    { bufferLogs: true },
  );
  configureApplication(app);
  const config = app.get(ConfigService);
  await app.listen(config.get<number>('PORT', 3000), '0.0.0.0');
}

if (require.main === module) {
  void bootstrap();
}
