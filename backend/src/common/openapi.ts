import { DocumentBuilder, SwaggerModule, getSchemaPath, type OpenAPIObject } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';
import { ApiErrorDto } from './dto/api-error.dto';

export function createApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('知序课堂 API')
    .setDescription('Online education backend API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config, { extraModels: [ApiErrorDto] });
  for (const path of Object.values(document.paths)) {
    for (const value of Object.values(path)) {
      const operation = value as { responses?: Record<string, unknown> };
      if (!operation?.responses) continue;
      operation.responses.default ??= {
        description: 'Standard API error',
        content: { 'application/json': { schema: { $ref: getSchemaPath(ApiErrorDto) } } },
      };
    }
  }
  return document;
}
