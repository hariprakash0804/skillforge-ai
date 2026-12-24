import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthModule', () => {
  let controller: HealthController;
  let prismaService: jest.Mocked<Pick<PrismaService, 'checkConnection'>>;

  beforeEach(async () => {
    prismaService = {
      checkConnection: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => (key === 'NODE_ENV' ? 'test' : undefined)),
          },
        },
        {
          provide: PrismaService,
          useValue: prismaService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns status ok when database is connected', async () => {
    prismaService.checkConnection.mockResolvedValue({ status: 'connected' });

    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('skillforge-api');
    expect(result.version).toBe('0.1.0');
    expect(result.environment).toBe('test');
    expect(result.database.status).toBe('connected');
    expect(typeof result.uptimeSeconds).toBe('number');
    expect(result.timestamp).toBeTruthy();
  });

  it('returns status degraded when database is unconfigured', async () => {
    prismaService.checkConnection.mockResolvedValue({
      status: 'unconfigured',
      message: 'DATABASE_URL environment variable is not set',
    });

    const result = await controller.check();

    expect(result.status).toBe('degraded');
    expect(result.database.status).toBe('unconfigured');
  });

  it('returns status degraded when database is disconnected', async () => {
    prismaService.checkConnection.mockResolvedValue({
      status: 'disconnected',
      message: 'Connection refused',
    });

    const result = await controller.check();

    expect(result.status).toBe('degraded');
    expect(result.database.status).toBe('disconnected');
  });
});
