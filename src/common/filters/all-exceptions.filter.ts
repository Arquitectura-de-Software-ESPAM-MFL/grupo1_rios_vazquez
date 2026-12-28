import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorPayload {
  statusCode: number;
  message: string | string[];
  error?: string;
  path: string;
  timestamp: string;
}

/**
 * Global exception filter that catches all unhandled errors and returns
 * a consistent, client-friendly JSON response without leaking internal details.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const payload = this.buildPayload(exception, request.url);
    response.status(payload.statusCode).json(payload);
  }

  private buildPayload(exception: unknown, path: string): ErrorPayload {
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        return {
          statusCode,
          message:
            (record['message'] as string | string[] | undefined) ??
            exception.message,
          error:
            typeof record['error'] === 'string' ? record['error'] : undefined,
          path,
          timestamp,
        };
      }

      return {
        statusCode,
        message: typeof body === 'string' ? body : exception.message,
        path,
        timestamp,
      };
    }

    const trace = exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(`Unhandled exception on ${path}`, trace);

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Error interno del servidor',
      error: 'Internal Server Error',
      path,
      timestamp,
    };
  }
}
