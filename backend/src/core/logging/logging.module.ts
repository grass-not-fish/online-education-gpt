import { Global, Injectable, Module, type LoggerService } from '@nestjs/common';
import pino, { type Logger } from 'pino';

@Injectable()
export class PinoLogger implements LoggerService {
  private readonly logger: Logger = pino({
    level: process.env.NODE_ENV === 'test' ? 'silent' : (process.env.LOG_LEVEL ?? 'info'),
    redact: {
      paths: [
        'password',
        'token',
        'authorization',
        'cookie',
        'req.headers.authorization',
        'req.headers.cookie',
      ],
      censor: '[REDACTED]',
    },
  });

  log(message: unknown, ...optionalParameters: unknown[]) {
    this.logger.info({ context: optionalParameters.at(-1) }, String(message));
  }

  error(message: unknown, ...optionalParameters: unknown[]) {
    const trace = typeof optionalParameters[0] === 'string' ? optionalParameters[0] : undefined;
    this.logger.error({ trace, context: optionalParameters.at(-1) }, String(message));
  }

  warn(message: unknown, ...optionalParameters: unknown[]) {
    this.logger.warn({ context: optionalParameters.at(-1) }, String(message));
  }

  debug(message: unknown, ...optionalParameters: unknown[]) {
    this.logger.debug({ context: optionalParameters.at(-1) }, String(message));
  }

  verbose(message: unknown, ...optionalParameters: unknown[]) {
    this.logger.trace({ context: optionalParameters.at(-1) }, String(message));
  }
}

@Global()
@Module({
  providers: [PinoLogger],
  exports: [PinoLogger],
})
export class LoggingModule {}
