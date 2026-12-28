import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Response } from 'express';
import { ErrorTrackerService } from './error-tracker.service';
import type { RequestWithContext } from './request-context.middleware';
import { StructuredLoggerService } from './structured-logger.service';

@Injectable()
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logger: StructuredLoggerService,
    private readonly errorTracker: ErrorTrackerService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithContext>();

    const routePath = (request?.originalUrl || request?.url || '/').split('?')[0];
    const requestId = request?.requestId;
    const correlationId = request?.correlationId;
    const isHttp = exception instanceof HttpException;
    const statusCode = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (statusCode >= 500) {
      this.errorTracker.captureException(exception, {
        requestId,
        correlationId,
        route: routePath,
        method: request?.method,
        statusCode,
        source: 'GlobalExceptionFilter',
      });

      if (!response.headersSent) {
        response.status(statusCode).json({
          statusCode,
          message: 'Internal server error',
          error: 'Internal Server Error',
          ...(requestId ? { requestId } : {}),
          timestamp: new Date().toISOString(),
        });
      }
      return;
    }

    const exceptionResponse = isHttp ? exception.getResponse() : 'Request error';
    const body =
      typeof exceptionResponse === 'string'
        ? {
            statusCode,
            message: exceptionResponse,
          }
        : {
            ...(exceptionResponse as Record<string, unknown>),
            statusCode,
          };

    this.logger.warn(
      `HTTP ${statusCode} on ${request?.method ?? 'UNKNOWN'} ${routePath}`,
      'GlobalExceptionFilter',
      {
        statusCode,
        method: request?.method,
        route: routePath,
        errorName: exception instanceof Error ? exception.name : 'HttpException',
      },
      { requestId, correlationId },
    );

    if (!response.headersSent) {
      response.status(statusCode).json({
        ...body,
        ...(requestId ? { requestId } : {}),
        timestamp: new Date().toISOString(),
      });
    }
  }
}
