import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { redactSensitiveData, redactString } from './redaction';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  environment: string;
  message: string;
  context?: string;
  requestId?: string;
  correlationId?: string;
  meta?: Record<string, unknown>;
}

/**
 * Centralized structured logger.
 * Emits single-line JSON in production and compact readable lines in development.
 * Logging errors are caught internally so they never crash request processing.
 */
@Injectable()
export class StructuredLoggerService {
  private readonly service = 'skillforge-api';
  private readonly environment: string;

  constructor(private readonly configService: ConfigService) {
    this.environment = this.configService.get<string>('NODE_ENV') ?? 'development';
  }

  info(message: string, context?: string, meta?: Record<string, unknown>, ids?: { requestId?: string; correlationId?: string }): void {
    this.write('info', message, context, meta, ids);
  }

  warn(message: string, context?: string, meta?: Record<string, unknown>, ids?: { requestId?: string; correlationId?: string }): void {
    this.write('warn', message, context, meta, ids);
  }

  error(message: string, context?: string, meta?: Record<string, unknown>, ids?: { requestId?: string; correlationId?: string }): void {
    this.write('error', message, context, meta, ids);
  }

  debug(message: string, context?: string, meta?: Record<string, unknown>, ids?: { requestId?: string; correlationId?: string }): void {
    if (this.environment === 'production') return;
    this.write('debug', message, context, meta, ids);
  }

  formatEntry(
    level: LogLevel,
    message: string,
    context?: string,
    meta?: Record<string, unknown>,
    ids?: { requestId?: string; correlationId?: string },
  ): StructuredLogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      environment: this.environment,
      message: redactString(message),
      ...(context ? { context } : {}),
      ...(ids?.requestId ? { requestId: ids.requestId } : {}),
      ...(ids?.correlationId ? { correlationId: ids.correlationId } : {}),
      ...(meta ? { meta: redactSensitiveData(meta) as Record<string, unknown> } : {}),
    };
  }

  private write(
    level: LogLevel,
    message: string,
    context?: string,
    meta?: Record<string, unknown>,
    ids?: { requestId?: string; correlationId?: string },
  ): void {
    try {
      const entry = this.formatEntry(level, message, context, meta, ids);
      const output =
        this.environment === 'production'
          ? JSON.stringify(entry)
          : `[${entry.timestamp}] ${level.toUpperCase()} ${context ? `[${context}] ` : ''}${entry.requestId ? `(req=${entry.requestId}) ` : ''}${entry.message}${entry.meta ? ` ${JSON.stringify(entry.meta)}` : ''}`;

      if (level === 'error') {
        process.stderr.write(`${output}\n`);
      } else {
        process.stdout.write(`${output}\n`);
      }
    } catch {
      // Never allow logging failures to crash request processing
    }
  }
}
