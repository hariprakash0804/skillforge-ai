import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MetricsSnapshot } from './metrics.service';
import { StructuredLoggerService } from './structured-logger.service';

export type AlertSeverity = 'warning' | 'critical';

export interface AlertEvent {
  code: string;
  severity: AlertSeverity;
  message: string;
  value: number;
  threshold: number;
  timestamp: string;
}

export const ALERT_THRESHOLDS = {
  errorRate5xxPercent: 2,
  p95LatencyMs: 1000,
  authFailuresPerWindow: 25,
  malwareScanFailuresPerWindow: 3,
  emailFailuresPerWindow: 5,
  storageFailuresPerWindow: 3,
} as const;

/**
 * Provider-independent alerting abstraction.
 * Evaluates metric snapshots against documented beta thresholds.
 * Emits structured log alerts locally; webhook dispatch activates ONLY when
 * ALERT_WEBHOOK_URL is explicitly configured (never claims unconfigured alerts are live).
 */
@Injectable()
export class AlertingService {
  constructor(
    private readonly configService: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {}

  isWebhookConfigured(): boolean {
    return Boolean(this.configService.get<string>('ALERT_WEBHOOK_URL')?.trim());
  }

  evaluateSnapshot(snapshot: MetricsSnapshot): AlertEvent[] {
    const now = new Date().toISOString();
    const alerts: AlertEvent[] = [];

    if (snapshot.totalRequests >= 20 && snapshot.errorRate5xx >= ALERT_THRESHOLDS.errorRate5xxPercent) {
      alerts.push({
        code: 'HIGH_5XX_ERROR_RATE',
        severity: 'critical',
        message: `HTTP 5xx rate (${snapshot.errorRate5xx}%) exceeds threshold`,
        value: snapshot.errorRate5xx,
        threshold: ALERT_THRESHOLDS.errorRate5xxPercent,
        timestamp: now,
      });
    }

    if (snapshot.latencyMs.p95 >= ALERT_THRESHOLDS.p95LatencyMs) {
      alerts.push({
        code: 'HIGH_P95_LATENCY',
        severity: 'warning',
        message: `p95 request latency (${snapshot.latencyMs.p95} ms) exceeds threshold`,
        value: snapshot.latencyMs.p95,
        threshold: ALERT_THRESHOLDS.p95LatencyMs,
        timestamp: now,
      });
    }

    if (snapshot.counters.authFailures >= ALERT_THRESHOLDS.authFailuresPerWindow) {
      alerts.push({
        code: 'AUTH_FAILURE_SPIKE',
        severity: 'warning',
        message: `Authentication failure count (${snapshot.counters.authFailures}) spiked`,
        value: snapshot.counters.authFailures,
        threshold: ALERT_THRESHOLDS.authFailuresPerWindow,
        timestamp: now,
      });
    }

    if (snapshot.counters.malwareScanFailures >= ALERT_THRESHOLDS.malwareScanFailuresPerWindow) {
      alerts.push({
        code: 'MALWARE_SCANNER_DEGRADED',
        severity: 'critical',
        message: `Malware scanner failures (${snapshot.counters.malwareScanFailures}) exceeded threshold`,
        value: snapshot.counters.malwareScanFailures,
        threshold: ALERT_THRESHOLDS.malwareScanFailuresPerWindow,
        timestamp: now,
      });
    }

    if (snapshot.counters.emailFailures >= ALERT_THRESHOLDS.emailFailuresPerWindow) {
      alerts.push({
        code: 'EMAIL_DELIVERY_FAILURES',
        severity: 'warning',
        message: `Email delivery failures (${snapshot.counters.emailFailures}) exceeded threshold`,
        value: snapshot.counters.emailFailures,
        threshold: ALERT_THRESHOLDS.emailFailuresPerWindow,
        timestamp: now,
      });
    }

    if (snapshot.counters.storageFailures >= ALERT_THRESHOLDS.storageFailuresPerWindow) {
      alerts.push({
        code: 'STORAGE_FAILURES',
        severity: 'critical',
        message: `Storage failures (${snapshot.counters.storageFailures}) exceeded threshold`,
        value: snapshot.counters.storageFailures,
        threshold: ALERT_THRESHOLDS.storageFailuresPerWindow,
        timestamp: now,
      });
    }

    return alerts;
  }

  async emit(event: AlertEvent): Promise<{ delivered: boolean; channel: 'webhook' | 'log_only' }> {
    this.logger.warn(`ALERT [${event.severity.toUpperCase()}] ${event.code}: ${event.message}`, 'AlertingService', {
      code: event.code,
      severity: event.severity,
      value: event.value,
      threshold: event.threshold,
    });

    const webhookUrl = this.configService.get<string>('ALERT_WEBHOOK_URL')?.trim();
    if (!webhookUrl) {
      return { delivered: false, channel: 'log_only' };
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
          signal: controller.signal,
        });
        return { delivered: res.ok, channel: 'webhook' };
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return { delivered: false, channel: 'webhook' };
    }
  }
}
