import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

const DEFAULT_SLOW_QUERY_MS = 500;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private connected = false;
  private readonly slowQueryThresholdMs: number;

  constructor(private readonly configService: ConfigService) {
    super({
      datasources: configService.get<string>('DATABASE_URL')
        ? { db: { url: configService.get<string>('DATABASE_URL') } }
        : undefined,
      log: [{ emit: 'event', level: 'query' }],
    });
    const configured = Number(configService.get<string>('SLOW_QUERY_THRESHOLD_MS') ?? DEFAULT_SLOW_QUERY_MS);
    this.slowQueryThresholdMs = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_SLOW_QUERY_MS;

    // Log ONLY slow query duration and safe target/operation verb — never params, PII, or raw literals.
    (this as unknown as { $on: (event: 'query', cb: (e: { query: string; duration: number }) => void) => void }).$on(
      'query',
      (event) => {
        if (event.duration >= this.slowQueryThresholdMs) {
          const verb = event.query.trim().split(/\s+/)[0]?.toUpperCase() || 'QUERY';
          this.logger.warn(
            `Slow database query detected: op=${verb} durationMs=${event.duration} thresholdMs=${this.slowQueryThresholdMs}`,
          );
        }
      },
    );
  }

  async onModuleInit(): Promise<void> {
    const dbUrl = this.configService.get<string>('DATABASE_URL');
    if (!dbUrl) {
      this.logger.warn('DATABASE_URL is not configured. Database health will report unconfigured.');
      return;
    }

    try {
      await this.$connect();
      this.connected = true;
      this.logger.log('Connected to PostgreSQL database.');
    } catch (error) {
      this.connected = false;
      const message = error instanceof Error ? error.message : 'Unknown connection error';
      this.logger.warn(`Could not connect to PostgreSQL on startup: ${message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.$disconnect();
      this.connected = false;
    }
  }

  async checkConnection(): Promise<{
    status: 'connected' | 'disconnected' | 'unconfigured';
    message?: string;
  }> {
    const dbUrl = this.configService.get<string>('DATABASE_URL');
    if (!dbUrl) {
      return {
        status: 'unconfigured',
        message: 'DATABASE_URL environment variable is not set',
      };
    }

    try {
      await this.$queryRaw`SELECT 1`;
      this.connected = true;
      return { status: 'connected' };
    } catch (error) {
      this.connected = false;
      const details = error instanceof Error ? error.message : 'Database ping failed';
      this.logger.error(`Database health check failed: ${details}`);
      return {
        status: 'disconnected',
        message: 'Database connection unavailable',
      };
    }
  }
}
