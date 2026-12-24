import type { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  it('redacts sensitive fields from audit metadata', async () => {
    const createMock = jest.fn().mockResolvedValue({ id: 'log-1' });
    const prisma = { auditLog: { create: createMock } } as unknown as PrismaService;
    const service = new AuditService(prisma);

    await service.record({
      organizationId: 'org-1',
      actorId: 'user-1',
      action: 'TEST_ACTION',
      entityType: 'Organization',
      entityId: 'org-1',
      metadata: {
        name: 'Acme',
        password: 'plain',
        tokenHash: 'hash',
        devToken: 'raw-token',
        nested: { refreshToken: 'secret-refresh' },
      },
    });

    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: {
          name: 'Acme',
          password: '[REDACTED]',
          tokenHash: '[REDACTED]',
          devToken: '[REDACTED]',
          nested: { refreshToken: '[REDACTED]' },
        },
      }),
    });
  });
});
