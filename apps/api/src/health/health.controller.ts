import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthCheckResponse } from '@skillforge/shared-types';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API and database health status' })
  @ApiOkResponse({ description: 'Returns service health and database connectivity status' })
  async check(): Promise<HealthCheckResponse> {
    return this.healthService.getHealth();
  }
}
