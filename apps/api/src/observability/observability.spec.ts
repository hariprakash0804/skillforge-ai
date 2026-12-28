import { ArgumentsHost, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthController } from '../health/health.controller';
import { HealthService } from '../health/health.service';
import type { PrismaService } from '../prisma/prisma.service';
import { AlertingService } from './alerting.service';
import { ErrorTrackerService } from './error-tracker.service';
import { GlobalExceptionFilter } from './global-exception.filter';
import { MetricsService } from './metrics.service';
import { redactSensitiveData } from './redaction';
import { sanitizeRequestId } from './request-context.middleware';
import { StructuredLoggerService } from './structured-logger.service';

describe('Phase 13 Stage 6 — Observability, Redaction, Alerts & Probes', () => {
  const makeConfig = (values: Record<string, string | undefined> = {}) =>
    ({ get: jest.fn((key: string) => values[key]) }) as unknown as ConfigService;

  it('recursively redacts sensitive keys, JWTs, DB URLs, and handles circular objects', () => {
    const payload: Record<string, unknown> = {
      email: 'user@example.com',
      password: 'MySecretPassword!1',
      nested: {
        authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.signaturevalue123',
        cookie: 'sf_refresh_token=abc',
        answer: { text: 'candidate essay' },
        expectedOutput: 'secret',
        dbUrl: 'postgresql://admin:supersecret@db.internal:5432/app',
      },
    };
    payload.self = payload;

    const redacted = redactSensitiveData(payload) as Record<string, unknown>;
    const nested = redacted.nested as Record<string, unknown>;

    expect(redacted.email).toBe('user@example.com');
    expect(redacted.password).toBe('[REDACTED]');
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.cookie).toBe('[REDACTED]');
    expect(nested.answer).toBe('[REDACTED]');
    expect(nested.expectedOutput).toBe('[REDACTED]');
    expect(nested.dbUrl).toBe('postgresql://[REDACTED]@db.internal:5432/app');
    expect(redacted.self).toBe('[CIRCULAR]');
  });

  it('sanitizes incoming request IDs and replaces CRLF/malformed IDs with UUIDs', () => {
    expect(sanitizeRequestId('req-abc_123.45')).toBe('req-abc_123.45');
    const replaced = sanitizeRequestId('bad\r\nid with spaces');
    expect(replaced).toMatch(/^[0-9a-f-]{36}$/i);
    expect(sanitizeRequestId(undefined)).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('computes rolling p50/p95/p99 latency and triggers alert thresholds', () => {
    const metrics = new MetricsService();
    for (let i = 1; i <= 20; i += 1) {
      metrics.recordRequest(i === 20 ? 500 : 200, i * 100, '/api/v1/assessments');
    }
    for (let i = 0; i < 25; i += 1) {
      metrics.recordRequest(401, 50, '/api/v1/auth/login');
    }
    metrics.increment('malwareScanFailures');
    metrics.increment('malwareScanFailures');
    metrics.increment('malwareScanFailures');

    const snapshot = metrics.getSnapshot();
    expect(snapshot.totalRequests).toBe(45);
    expect(snapshot.status5xx).toBe(1);
    expect(snapshot.counters.authFailures).toBe(25);
    expect(snapshot.latencyMs.p95).toBeGreaterThanOrEqual(1000);

    const logger = new StructuredLoggerService(makeConfig({ NODE_ENV: 'test' }));
    const alerting = new AlertingService(makeConfig(), logger);
    const alerts = alerting.evaluateSnapshot(snapshot);
    const codes = alerts.map((a) => a.code);

    expect(codes).toContain('HIGH_5XX_ERROR_RATE');
    expect(codes).toContain('HIGH_P95_LATENCY');
    expect(codes).toContain('AUTH_FAILURE_SPIKE');
    expect(codes).toContain('MALWARE_SCANNER_DEGRADED');
  });

  it('structured logger never throws even on unserializable objects', () => {
    const logger = new StructuredLoggerService(makeConfig({ NODE_ENV: 'production' }));
    const writeSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const badMeta: Record<string, unknown> = { ok: true, big: BigInt(123) };
    expect(() => logger.info('test message', 'Spec', badMeta)).not.toThrow();
    writeSpy.mockRestore();
  });

  it('separates liveness (200) from readiness (503 when PostgreSQL is disconnected)', async () => {
    const prismaMock = {
      checkConnection: jest.fn().mockResolvedValue({ status: 'disconnected' }),
    } as unknown as PrismaService;

    const service = new HealthService(makeConfig({ NODE_ENV: 'test' }), prismaMock);
    const controller = new HealthController(service);

    const live = controller.liveness();
    expect(live.status).toBe('ok');
    expect(prismaMock.checkConnection).not.toHaveBeenCalled();

    await expect(controller.readiness()).rejects.toThrow(ServiceUnavailableException);
  });

  it('tracks in-flight and slow requests safely without negative counts', () => {
    const metrics = new MetricsService();
    metrics.incrementInFlight();
    metrics.decrementInFlight();
    metrics.decrementInFlight();
    metrics.recordRequest(200, 1250, '/api/v1/organizations/1/analytics/overview');

    const snapshot = metrics.getSnapshot();
    expect(snapshot.inFlightRequests).toBe(0);
    expect(snapshot.slowRequestsOver1s).toBe(1);
    expect(snapshot.totalRequests).toBe(1);
  });

  it('masks 500 internal errors while preserving 4xx messages in GlobalExceptionFilter', () => {
    const logger = new StructuredLoggerService(makeConfig({ NODE_ENV: 'production' }));
    const stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const stdoutSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const errorTracker = new ErrorTrackerService(makeConfig({ NODE_ENV: 'production' }), logger);
    const captureSpy = jest.spyOn(errorTracker, 'captureException');
    const filter = new GlobalExceptionFilter(logger, errorTracker);

    const status = jest.fn().mockReturnThis();
    const json = jest.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ headersSent: false, status, json }),
        getRequest: () => ({
          method: 'GET',
          originalUrl: '/api/v1/test',
          requestId: 'req-test-1',
          correlationId: 'corr-test-1',
        }),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(new Error('postgresql://admin:secret@host/db leaked detail'), host);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Internal server error',
        requestId: 'req-test-1',
      }),
    );
    expect(captureSpy).toHaveBeenCalledTimes(1);

    status.mockClear();
    json.mockClear();
    filter.catch(new BadRequestException('Invalid payload'), host);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: 'Invalid payload',
        requestId: 'req-test-1',
      }),
    );

    stderrSpy.mockRestore();
    stdoutSpy.mockRestore();
  });
});
