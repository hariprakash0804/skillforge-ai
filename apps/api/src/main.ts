import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { MetricsService } from './observability/metrics.service';
import { createRequestContextMiddleware } from './observability/request-context.middleware';
import { StructuredLoggerService } from './observability/structured-logger.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const structuredLogger = app.get(StructuredLoggerService);
  const metricsService = app.get(MetricsService);
  const logger = new Logger('Bootstrap');

  process.on('unhandledRejection', (reason) => {
    structuredLogger.error(
      'Unhandled promise rejection',
      'Process',
      { error: reason instanceof Error ? reason : String(reason) },
    );
  });

  process.on('uncaughtException', (error) => {
    structuredLogger.error('Uncaught exception', 'Process', { error });
  });

  const apiPrefix = configService.get<string>('API_PREFIX') ?? 'api/v1';
  const rawPort = process.env.PORT?.trim()
    ? process.env.PORT.trim()
    : String(configService.get<number>('API_PORT') ?? 4000);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid listening port configuration: expected integer 1-65535`);
  }
  const corsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';
  const nodeEnv = configService.get<string>('NODE_ENV') ?? 'development';

  const allowedOrigins = corsOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, '').toLowerCase())
    .filter((origin) => origin.length > 0 && origin !== '*');

  app.enableShutdownHooks();
  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
    set?: (setting: string, value: unknown) => void;
  };
  expressApp.disable?.('x-powered-by');
  if (configService.get<string>('TRUST_PROXY') === 'true') {
    expressApp.set?.('trust proxy', 1);
  }
  app.use(
    helmet({
      hsts:
        nodeEnv === 'production'
          ? { maxAge: 31_536_000, includeSubDomains: true }
          : false,
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(json({ limit: '1mb' }));
  app.use(urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(createRequestContextMiddleware(structuredLogger, metricsService));
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow non-browser requests without an Origin header (e.g., health probes, curl)
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '').toLowerCase();
      callback(null, allowedOrigins.includes(normalized));
    },
    credentials: true,
  });

  app.setGlobalPrefix(apiPrefix);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('SkillForge AI API')
      .setDescription('AI-powered technical assessment and recruitment platform REST API')
      .setVersion('0.2.0')
      .addBearerAuth()
      .addCookieAuth('sf_refresh_token')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
    logger.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`SkillForge API listening on http://0.0.0.0:${port}/${apiPrefix}`);
  structuredLogger.info('SkillForge API started', 'Bootstrap', {
    port,
    host: '0.0.0.0',
    apiPrefix,
    nodeEnv,
    trustProxy: configService.get<string>('TRUST_PROXY') === 'true',
    cookieSameSite: configService.get<string>('COOKIE_SAME_SITE') ?? 'lax',
    emailProvider: configService.get<string>('EMAIL_PROVIDER') ?? 'mock',
    storageProvider: configService.get<string>('STORAGE_PROVIDER') ?? 'local',
    judge0Configured: Boolean(configService.get<string>('JUDGE0_API_URL')?.trim()),
    clamavConfigured: Boolean(configService.get<string>('CLAMAV_HOST')?.trim()),
    alertWebhookConfigured: Boolean(configService.get<string>('ALERT_WEBHOOK_URL')?.trim()),
  });
}

void bootstrap();
