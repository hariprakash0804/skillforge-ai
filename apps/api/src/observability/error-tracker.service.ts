import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { redactSensitiveData } from './redaction';
import { StructuredLoggerService } from './structured-logger.service';

export interface ErrorCaptureContext {
  requestId?: string;
  correlationId?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  source?: string;
}

/**
 * Provider-independent error tracking abstraction.
 * Defaults to zero-cost redacted structured server logging.
 * Optional external dispatch activates ONLY when ERROR_TRACKING_WEBHOOK_URL is explicitly configured.
 */
@Injectable()
export class ErrorTrackerService {
  constructor(
    private readonly configService: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('ERROR_TRACKING_WEBHOOK_URL')?.trim());
  }

  captureException(error: unknown, context: ErrorCaptureContext = {}): void {
    const errObj = error instanceof Error ? error : new Error(String(error));
    const safeMeta = redactSensitiveData({
      errorName: errObj.name,
      errorMessage: errObj.message,
      stack: errObj.stack,
      route: context.route,
      method: context.method,
      statusCode: context.statusCode,
      source: context.source ?? 'API',
    }) as Record<string, unknown>;

    this.logger.error(
      `Captured exception: ${errObj.name}`,
      'ErrorTrackerService',
      safeMeta,
      { requestId: context.requestId, correlationId: context.correlationId },
    );

    const webhookUrl = this.configService.get<string>('ERROR_TRACKING_WEBHOOK_URL')?.trim();
    if (!webhookUrl) {
      return;
    }

    // Best-effort fire-and-forget notification; never blocks or throws into request path.
    const payload = {
      service: 'skillforge-api',
      environment: this.configService.get<string>('NODE_ENV') ?? 'development',
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      route: context.route,
      method: context.method,
      statusCode: context.statusCode,
      errorName: errObj.name,
      errorMessage: safeMeta.errorMessage,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
      .catch(() => {
        // Swallow webhook transport failures so application stability is unaffected
      })
      .finally(() => clearTimeout(timer));
  }
}
