import { Injectable } from '@nestjs/common';

export interface MetricsSnapshot {
  windowStartedAt: string;
  totalRequests: number;
  inFlightRequests: number;
  slowRequestsOver1s: number;
  status4xx: number;
  status5xx: number;
  errorRate5xx: number;
  latencyMs: {
    p50: number;
    p95: number;
    p99: number;
    max: number;
  };
  counters: {
    authFailures: number;
    emailFailures: number;
    storageFailures: number;
    malwareScanFailures: number;
    aiErrors: number;
  };
}

const MAX_LATENCY_SAMPLES = 1000;

@Injectable()
export class MetricsService {
  private windowStartedAt = new Date().toISOString();
  private totalRequests = 0;
  private inFlightRequests = 0;
  private slowRequestsOver1s = 0;
  private status4xx = 0;
  private status5xx = 0;
  private latencies: number[] = [];
  private counters = {
    authFailures: 0,
    emailFailures: 0,
    storageFailures: 0,
    malwareScanFailures: 0,
    aiErrors: 0,
  };

  incrementInFlight(): void {
    this.inFlightRequests += 1;
  }

  decrementInFlight(): void {
    if (this.inFlightRequests > 0) {
      this.inFlightRequests -= 1;
    }
  }

  recordRequest(statusCode: number, durationMs: number, path: string): void {
    this.totalRequests += 1;
    if (durationMs >= 1000) {
      this.slowRequestsOver1s += 1;
    }
    if (statusCode >= 500) {
      this.status5xx += 1;
    } else if (statusCode >= 400) {
      this.status4xx += 1;
    }
    if ((statusCode === 401 || statusCode === 403) && path.includes('/auth/')) {
      this.counters.authFailures += 1;
    }
    this.latencies.push(Math.max(0, durationMs));
    if (this.latencies.length > MAX_LATENCY_SAMPLES) {
      this.latencies.shift();
    }
  }

  increment(counter: keyof MetricsService['counters']): void {
    this.counters[counter] += 1;
  }

  getSnapshot(): MetricsSnapshot {
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const pick = (percentile: number): number => {
      if (sorted.length === 0) return 0;
      const idx = Math.min(sorted.length - 1, Math.floor((percentile / 100) * sorted.length));
      return Number(sorted[idx].toFixed(2));
    };

    const errorRate5xx =
      this.totalRequests > 0 ? Number(((this.status5xx / this.totalRequests) * 100).toFixed(2)) : 0;

    return {
      windowStartedAt: this.windowStartedAt,
      totalRequests: this.totalRequests,
      inFlightRequests: this.inFlightRequests,
      slowRequestsOver1s: this.slowRequestsOver1s,
      status4xx: this.status4xx,
      status5xx: this.status5xx,
      errorRate5xx,
      latencyMs: {
        p50: pick(50),
        p95: pick(95),
        p99: pick(99),
        max: sorted.length > 0 ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
      },
      counters: { ...this.counters },
    };
  }

  reset(): void {
    this.windowStartedAt = new Date().toISOString();
    this.totalRequests = 0;
    this.inFlightRequests = 0;
    this.slowRequestsOver1s = 0;
    this.status4xx = 0;
    this.status5xx = 0;
    this.latencies = [];
    this.counters = {
      authFailures: 0,
      emailFailures: 0,
      storageFailures: 0,
      malwareScanFailures: 0,
      aiErrors: 0,
    };
  }
}
