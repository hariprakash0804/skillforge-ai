import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { HealthCheckResponse } from '@skillforge/shared-types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
  ) {}

  getLiveness(): { status: 'ok'; service: string; uptimeSeconds: number; timestamp: string } {
    return {
      status: 'ok',
      service: 'skillforge-api',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  async getReadiness(): Promise<{
    ready: boolean;
    database: { status: 'connected' | 'disconnected' | 'unconfigured'; latencyMs: number };
    timestamp: string;
  }> {
    const start = Date.now();
    const database = await this.prismaService.checkConnection();
    const latencyMs = Date.now() - start;
    return {
      ready: database.status === 'connected',
      database: { status: database.status, latencyMs },
      timestamp: new Date().toISOString(),
    };
  }

  async getHealth(): Promise<HealthCheckResponse> {
    const database = await this.prismaService.checkConnection();
    const isHealthy = database.status === 'connected';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'skillforge-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: this.configService.get<string>('NODE_ENV') ?? 'development',
      database,
    };
  }
}
