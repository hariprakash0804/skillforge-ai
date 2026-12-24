import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  it('returns unconfigured when DATABASE_URL is missing', async () => {
    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const service = new PrismaService(config);

    const result = await service.checkConnection();

    expect(result).toEqual({
      status: 'unconfigured',
      message: 'DATABASE_URL environment variable is not set',
    });
  });

  it('does not leak raw error details when database query fails', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'DATABASE_URL' ? 'postgresql://user:secret@internal-host:5432/db' : undefined,
      ),
    } as unknown as ConfigService;
    const service = new PrismaService(config);
    jest
      .spyOn(service, '$queryRaw')
      .mockRejectedValueOnce(new Error('connect ECONNREFUSED internal-host:5432'));

    const result = await service.checkConnection();

    expect(result).toEqual({
      status: 'disconnected',
      message: 'Database connection unavailable',
    });
  });
});
