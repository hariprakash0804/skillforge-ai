import { Algorithm, hash as argon2Hash } from '@node-rs/argon2';
import { PrismaClient, UserRole, UserStatus } from '@prisma/client';
import { getValidatedE2eDatabaseUrl } from './env';

export async function seedSyntheticUser(
  prisma: PrismaClient,
  input: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    isVerified?: boolean;
  },
): Promise<{ id: string; email: string }> {
  getValidatedE2eDatabaseUrl();
  const [firstName, ...rest] = input.name.trim().split(/\s+/);
  const passwordHash = await argon2Hash(input.password, {
    algorithm: Algorithm.Argon2id,
    memoryCost: 16384,
    timeCost: 1,
    parallelism: 1,
  });
  const created = await prisma.user.create({
    data: {
      email: input.email.trim().toLowerCase(),
      passwordHash,
      firstName: firstName || 'E2E',
      lastName: rest.join(' ') || 'User',
      role: input.role ?? UserRole.CANDIDATE,
      status: UserStatus.ACTIVE,
      isVerified: input.isVerified ?? false,
      isActive: true,
    },
    select: { id: true, email: true },
  });
  return created;
}

export interface TrackedE2eRecords {
  userIds: string[];
  organizationIds: string[];
}

export function createTrackedRecords(): TrackedE2eRecords {
  return {
    userIds: [],
    organizationIds: [],
  };
}

/**
 * Creates a PrismaClient strictly bound to a validated disposable *_test / *_e2e database.
 * Aborts before connecting if database safety validation fails.
 */
export function createE2ePrismaClient(): PrismaClient {
  const url = getValidatedE2eDatabaseUrl();
  return new PrismaClient({
    datasources: {
      db: { url },
    },
  });
}

/**
 * Deletes ONLY records explicitly tracked by the current test run in FK-safe order.
 * Never truncates tables or deletes records outside the current test run.
 */
export async function cleanupTrackedRecords(
  prisma: PrismaClient,
  tracked: TrackedE2eRecords,
): Promise<void> {
  // Always revalidate safety before executing any cleanup SQL
  getValidatedE2eDatabaseUrl();

  if (tracked.organizationIds.length > 0) {
    await prisma.evaluation.deleteMany({
      where: {
        attempt: {
          assessment: {
            organizationId: { in: tracked.organizationIds },
          },
        },
      },
    });
    await prisma.assessmentAttempt.deleteMany({
      where: {
        assessment: {
          organizationId: { in: tracked.organizationIds },
        },
      },
    });
    await prisma.assessment.deleteMany({
      where: {
        organizationId: { in: tracked.organizationIds },
      },
    });
    await prisma.question.deleteMany({
      where: {
        organizationId: { in: tracked.organizationIds },
      },
    });
    await prisma.organization.deleteMany({
      where: { id: { in: tracked.organizationIds } },
    });
  }

  if (tracked.userIds.length > 0) {
    await prisma.storedFile.deleteMany({
      where: { ownerId: { in: tracked.userIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: tracked.userIds } },
    });
  }
}

/**
 * Cleans up any synthetic users/orgs created by a specific runId prefix (e2e-<runId>-).
 */
export async function cleanupByRunId(prisma: PrismaClient, runId: string): Promise<void> {
  getValidatedE2eDatabaseUrl();
  const safeRunId = runId.replace(/[^a-z0-9-]/gi, '');
  if (!safeRunId || safeRunId.length < 4) {
    throw new Error('SAFETY ABORT: Invalid runId supplied for scoped E2E cleanup.');
  }

  const users = await prisma.user.findMany({
    where: { email: { startsWith: `e2e-${safeRunId}-` } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);

  const orgs = await prisma.organization.findMany({
    where: {
      OR: [
        { slug: { startsWith: `e2e-${safeRunId}-` } },
        { slug: { contains: safeRunId } },
        ...(userIds.length > 0
          ? [{ members: { some: { userId: { in: userIds } } } }]
          : []),
      ],
    },
    select: { id: true },
  });

  await cleanupTrackedRecords(prisma, {
    organizationIds: orgs.map((o) => o.id),
    userIds,
  });
}
