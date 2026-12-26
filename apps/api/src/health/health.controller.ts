import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { HealthCheckResponse } from '@skillforge/shared-types';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Check API and database health status' })
  @ApiOkResponse({ description: 'Returns service health and database connectivity status' })
  async check(): Promise<HealthCheckResponse> {
    return this.healthService.getHealth();
  }

  @SkipThrottle()
  @Get('live')
  @ApiOperation({ summary: 'Process liveness probe (does not query external dependencies)' })
  @ApiOkResponse({ description: 'Process is alive and serving requests' })
  liveness() {
    return this.healthService.getLiveness();
  }

  @SkipThrottle()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe checking PostgreSQL connectivity and latency' })
  @ApiOkResponse({ description: 'Service is ready to receive traffic' })
  @ApiServiceUnavailableResponse({ description: 'Database dependency is unavailable' })
  async readiness() {
    const result = await this.healthService.getReadiness();
    if (!result.ready) {
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
