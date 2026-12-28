import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { MetricsService } from './metrics.service';
import type { StructuredLoggerService } from './structured-logger.service';

const SAFE_ID_REGEX = /^[A-Za-z0-9._:-]{1,128}$/;

export function sanitizeRequestId(raw: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (SAFE_ID_REGEX.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export interface RequestWithContext extends Request {
  requestId?: string;
  correlationId?: string;
}

export function createRequestContextMiddleware(
  logger: StructuredLoggerService,
  metrics: MetricsService,
) {
  return (req: RequestWithContext, res: Response, next: NextFunction): void => {
    const start = Date.now();
    const requestId = sanitizeRequestId(req.headers['x-request-id']);
    const correlationId = req.headers['x-correlation-id']
      ? sanitizeRequestId(req.headers['x-correlation-id'])
      : requestId;

    req.requestId = requestId;
    req.correlationId = correlationId;
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-correlation-id', correlationId);

    metrics.incrementInFlight();
    let settled = false;
    const settleInFlight = () => {
      if (!settled) {
        settled = true;
        metrics.decrementInFlight();
      }
    };

    res.on('close', settleInFlight);
    res.on('finish', () => {
      settleInFlight();
      const durationMs = Date.now() - start;
      const routePath = (req.originalUrl || req.url || '/').split('?')[0];
      metrics.recordRequest(res.statusCode, durationMs, routePath);

      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
      logger[level](
        `${req.method} ${routePath} ${res.statusCode}`,
        'HTTP',
        {
          method: req.method,
          route: routePath,
          statusCode: res.statusCode,
          durationMs,
          outcome: res.statusCode >= 400 ? 'error' : 'ok',
        },
        { requestId, correlationId },
      );
    });

    next();
  };
}
