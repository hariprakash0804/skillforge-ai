import { Global, Module } from '@nestjs/common';
import { AlertingService } from './alerting.service';
import { ErrorTrackerService } from './error-tracker.service';
import { GlobalExceptionFilter } from './global-exception.filter';
import { MetricsService } from './metrics.service';
import { StructuredLoggerService } from './structured-logger.service';

@Global()
@Module({
  providers: [
    StructuredLoggerService,
    MetricsService,
    AlertingService,
    ErrorTrackerService,
    GlobalExceptionFilter,
  ],
  exports: [
    StructuredLoggerService,
    MetricsService,
    AlertingService,
    ErrorTrackerService,
    GlobalExceptionFilter,
  ],
})
export class ObservabilityModule {}
