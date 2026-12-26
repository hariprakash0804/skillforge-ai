import { Global, Module } from '@nestjs/common';
import { AlertingService } from './alerting.service';
import { MetricsService } from './metrics.service';
import { StructuredLoggerService } from './structured-logger.service';

@Global()
@Module({
  providers: [StructuredLoggerService, MetricsService, AlertingService],
  exports: [StructuredLoggerService, MetricsService, AlertingService],
})
export class ObservabilityModule {}
