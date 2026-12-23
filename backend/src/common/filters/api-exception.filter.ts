import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type ExceptionFilter,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';

interface ExceptionBody {
  code?: string;
  message?: string | string[];
  fieldErrors?: Record<string, string>;
  hitWords?: string[];
}

const statusCodes: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'VALIDATION_FAILED',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<FastifyRequest>();
    const response = context.getResponse<FastifyReply>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const rawBody = exception instanceof HttpException ? exception.getResponse() : undefined;
    const body: ExceptionBody =
      typeof rawBody === 'object' && rawBody !== null
        ? rawBody
        : { message: typeof rawBody === 'string' ? rawBody : undefined };
    const headerRequestId = request.headers['x-request-id'];
    const requestId = typeof headerRequestId === 'string' ? headerRequestId : request.id;
    const messages = body.message;
    const message = Array.isArray(messages)
      ? messages.join('; ')
      : (messages ?? (status === 500 ? '服务器内部错误' : '请求失败'));

    response
      .header('X-Request-ID', requestId)
      .status(status)
      .send({
        code: body.code ?? statusCodes[status] ?? 'INTERNAL_ERROR',
        message,
        ...(body.fieldErrors ? { fieldErrors: body.fieldErrors } : {}),
        ...(body.hitWords ? { hitWords: body.hitWords } : {}),
        requestId,
      });
  }
}
