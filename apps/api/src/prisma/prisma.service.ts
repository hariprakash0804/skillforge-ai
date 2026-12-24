import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private connected = false;

  constructor(private readonly configService: ConfigService) {
    super({
      datasources: configService.get<string>('DATABASE_URL')
        ? { db: { url: configService.get<string>('DATABASE_URL') } }
        : undefined,
    });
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
