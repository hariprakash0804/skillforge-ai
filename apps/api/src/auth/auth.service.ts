import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  MembershipStatus,
  OrganizationStatus,
  User,
  UserRole,
  UserStatus,
} from '@prisma/client';
import type {
  AuthTokenResponse,
  AuthUser,
  OrganizationAuthResponse,
  OrganizationLoginResponse,
} from '@skillforge/shared-types';
import { Algorithm, hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
  SessionMetadata,
} from './auth.types';
import type { LoginDto } from './dto/login.dto';
import type { OrganizationRegisterDto } from './dto/organization-auth.dto';
import type { RegisterDto } from './dto/register.dto';

export interface AuthResult<T = AuthTokenResponse> {
  response: T;
  refreshToken: string;
  refreshMaxAgeMs: number;
}

const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_IN = '7d';
const PASSWORD_RESET_TTL_MINUTES = 30;
const EMAIL_VERIFICATION_TTL_HOURS = 24;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyHashPromise: Promise<string> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: RegisterDto, meta: SessionMetadata = {}): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const { firstName, lastName } = this.splitName(dto.name);
    const passwordHash = await this.hashPassword(dto.password);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: UserRole.CANDIDATE, // Never allow self-assignment of privileged roles
        status: UserStatus.ACTIVE,
        isVerified: false,
        isActive: true,
      },
    });

    const session = await this.createSession(user, meta);
    await this.issueEmailVerification(user).catch(() => undefined);
    return session;
  }

  async login(dto: LoginDto, meta: SessionMetadata = {}): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.deletedAt || !user.isActive || user.status !== UserStatus.ACTIVE) {
      // Perform dummy Argon2id verification to mitigate timing-based account enumeration
      await this.verifyPassword(await this.getDummyHash(), dto.password);
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await this.verifyPassword(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const session = await this.createSession(user, meta);
    await this.issueEmailVerification(user).catch(() => undefined);
    return session;
  }

  async registerOrganization(
    dto: OrganizationRegisterDto,
    meta: SessionMetadata = {},
  ): Promise<AuthResult<OrganizationAuthResponse>> {
    const email = dto.email.trim().toLowerCase();
    const orgName = dto.organizationName.trim();
    const slug = this.slugifyOrganizationName(orgName);
    if (!slug) {
      throw new BadRequestException('Organization name must contain letters or numbers');
    }

    const { firstName, lastName } = this.splitName(dto.name);
    const passwordHash = await this.hashPassword(dto.password);

    const result = await this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({ where: { email } });
      if (existingUser) {
        throw new ConflictException('An account with this email already exists');
      }

      const existingOrg = await tx.organization.findUnique({ where: { slug } });
      if (existingOrg) {
        throw new ConflictException('An organization with this name already exists');
      }

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          role: UserRole.ORGANIZATION_ADMIN, // Never allow SUPER_ADMIN via registration
          status: UserStatus.ACTIVE,
          isVerified: false,
          isActive: true,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: orgName,
          slug,
          status: OrganizationStatus.ACTIVE,
          isActive: true,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          role: UserRole.ORGANIZATION_ADMIN,
          status: MembershipStatus.ACTIVE,
        },
      });

      await this.auditService.record(
        {
          organizationId: organization.id,
          actorId: user.id,
          action: 'ORGANIZATION_CREATED',
          entityType: 'Organization',
          entityId: organization.id,
          metadata: {
            name: organization.name,
            slug: organization.slug,
            source: 'organization_registration',
          },
        },
        tx,
      );

      const issued = await this.issueTokens(user);
      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: this.hashToken(issued.refreshToken),
          expiresAt: new Date(Date.now() + issued.refreshMaxAgeMs),
          userAgent: meta.userAgent?.slice(0, 500),
          ipAddress: meta.ipAddress?.slice(0, 100),
        },
      });

      return { user, organization, ...issued };
    });

    await this.issueEmailVerification(result.user).catch(() => undefined);

    return {
      response: {
        accessToken: result.accessToken,
        expiresIn: result.accessExpiresIn,
        user: this.mapUser(result.user),
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          slug: result.organization.slug,
        },
      },
      refreshToken: result.refreshToken,
      refreshMaxAgeMs: result.refreshMaxAgeMs,
    };
  }

  async loginOrganization(
    dto: LoginDto,
    meta: SessionMetadata = {},
  ): Promise<AuthResult<OrganizationLoginResponse>> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.deletedAt || !user.isActive || user.status !== UserStatus.ACTIVE) {
      await this.verifyPassword(await this.getDummyHash(), dto.password);
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await this.verifyPassword(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const allowedOrgRoles: UserRole[] = [UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER];
    const activeMembership = await this.prisma.organizationMember.findFirst({
      where: {
        userId: user.id,
        status: MembershipStatus.ACTIVE,
        role: { in: allowedOrgRoles },
        organization: {
          deletedAt: null,
          status: OrganizationStatus.ACTIVE,
        },
      },
      orderBy: { createdAt: 'asc' },
      select: { organizationId: true },
    });

    if (user.role !== UserRole.SUPER_ADMIN && !activeMembership) {
      throw new ForbiddenException(
        'This account does not have organization member access.',
      );
    }

    const session = await this.createSession(user, meta);
    return {
      response: {
        ...session.response,
        organizationId: activeMembership?.organizationId ?? null,
      },
      refreshToken: session.refreshToken,
      refreshMaxAgeMs: session.refreshMaxAgeMs,
    };
  }

  async refresh(refreshToken: string | undefined, meta: SessionMetadata = {}): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const refreshSecret = this.getRequiredSecret('JWT_REFRESH_SECRET');
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || !payload.sub || !payload.jti) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);

    const result = await this.prisma.$transaction(async (tx) => {
      const storedToken = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!storedToken) {
        return { kind: 'invalid' as const };
      }

      const now = new Date();

      // Reuse detection: presenting an already-revoked token revokes all user sessions.
      // IMPORTANT: Return a sentinel instead of throwing inside $transaction so PostgreSQL
      // commits the revocation instead of rolling it back!
      if (storedToken.revokedAt) {
        await tx.refreshToken.updateMany({
          where: { userId: storedToken.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'reuse' as const, userId: storedToken.userId };
      }

      // Atomically claim this token via conditional update so concurrent refreshes
      // cannot both rotate the same token under READ COMMITTED isolation.
      const claimed = await tx.refreshToken.updateMany({
        where: { id: storedToken.id, revokedAt: null },
        data: { revokedAt: now },
      });

      if (claimed.count === 0) {
        await tx.refreshToken.updateMany({
          where: { userId: storedToken.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'concurrent_reuse' as const, userId: storedToken.userId };
      }

      if (storedToken.expiresAt <= now) {
        return { kind: 'expired' as const };
      }

      const user = storedToken.user;
      if (user.deletedAt || !user.isActive || user.status !== UserStatus.ACTIVE) {
        return { kind: 'inactive' as const };
      }

      const issued = await this.issueTokens(user);

      const newTokenRecord = await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: this.hashToken(issued.refreshToken),
          expiresAt: new Date(Date.now() + issued.refreshMaxAgeMs),
          userAgent: meta.userAgent?.slice(0, 500),
          ipAddress: meta.ipAddress?.slice(0, 100),
        },
      });

      await tx.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          replacedByTokenId: newTokenRecord.id,
        },
      });

      return {
        kind: 'ok' as const,
        user,
        ...issued,
      };
    });

    if (result.kind === 'invalid') {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (result.kind === 'reuse') {
      this.logger.warn(`Refresh token reuse detected for userId=${result.userId}`);
      throw new UnauthorizedException('Refresh token reuse detected. All sessions revoked.');
    }
    if (result.kind === 'concurrent_reuse') {
      this.logger.warn(`Concurrent refresh token reuse detected for userId=${result.userId}`);
      throw new UnauthorizedException('Refresh token reuse detected. All sessions revoked.');
    }
    if (result.kind === 'expired') {
      throw new UnauthorizedException('Refresh token has expired');
    }
    if (result.kind === 'inactive') {
      throw new UnauthorizedException('Account is not active');
    }

    return {
      response: {
        accessToken: result.accessToken,
        expiresIn: result.accessExpiresIn,
        user: this.mapUser(result.user),
      },
      refreshToken: result.refreshToken,
      refreshMaxAgeMs: result.refreshMaxAgeMs,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const tokenHash = this.hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt || !user.isActive || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account not found or inactive');
    }
    return this.mapUser(user);
  }

  async requestPasswordReset(emailInput: string): Promise<{ message: string }> {
    const genericMessage =
      'If an account with that email exists, a password reset link has been sent.';
    const email = emailInput.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.deletedAt || !user.isActive || user.status !== UserStatus.ACTIVE) {
      return { message: genericMessage };
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

    const tokenRecord = await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });

      const created = await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.auditService.record(
        {
          actorId: user.id,
          action: 'PASSWORD_RESET_REQUESTED',
          entityType: 'PasswordResetToken',
          entityId: created.id,
          metadata: { expiresAt: expiresAt.toISOString() },
        },
        tx,
      );

      return created;
    });

    await this.emailService.sendPasswordReset({
      to: user.email,
      token: rawToken,
      expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
      requestId: tokenRecord.id,
    });

    return { message: genericMessage };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const tokenHash = this.hashToken(token.trim());
    const now = new Date();

    const existing = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existing ||
      existing.usedAt !== null ||
      existing.expiresAt <= now ||
      !existing.user ||
      existing.user.deletedAt ||
      !existing.user.isActive ||
      existing.user.status !== UserStatus.ACTIVE
    ) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const newPasswordHash = await this.hashPassword(newPassword);

    await this.prisma.$transaction(async (tx) => {
      // Atomic single-use claim prevents concurrent token replay
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: existing.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('Invalid or expired password reset token');
      }

      await tx.user.update({
        where: { id: existing.userId },
        data: { passwordHash: newPasswordHash },
      });

      // Revoke all active refresh token sessions immediately after password reset
      await tx.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.auditService.record(
        {
          actorId: existing.userId,
          action: 'PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: existing.userId,
        },
        tx,
      );
    });

    return { message: 'Password has been reset successfully. Please sign in with your new password.' };
  }

  async resendEmailVerification(emailInput: string): Promise<{ message: string }> {
    const genericMessage =
      'If an unverified account with that email exists, a verification link has been sent.';
    const email = emailInput.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (
      !user ||
      user.deletedAt ||
      !user.isActive ||
      user.status !== UserStatus.ACTIVE ||
      user.isVerified
    ) {
      return { message: genericMessage };
    }

    await this.issueEmailVerification(user);
    return { message: genericMessage };
  }

  async verifyEmail(token: string): Promise<{ message: string }> {
    const tokenHash = this.hashToken(token.trim());
    const now = new Date();

    const existing = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existing ||
      existing.usedAt !== null ||
      existing.expiresAt <= now ||
      !existing.user ||
      existing.user.deletedAt
    ) {
      throw new BadRequestException('Invalid or expired email verification token');
    }

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({
        where: {
          id: existing.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('Invalid or expired email verification token');
      }

      await tx.user.update({
        where: { id: existing.userId },
        data: { isVerified: true },
      });

      await this.auditService.record(
        {
          actorId: existing.userId,
          action: 'EMAIL_VERIFIED',
          entityType: 'User',
          entityId: existing.userId,
        },
        tx,
      );
    });

    return { message: 'Email address verified successfully.' };
  }

  private async issueEmailVerification(user: Pick<User, 'id' | 'email' | 'isVerified'>): Promise<void> {
    if (user.isVerified) return;

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000);

    const tokenRecord = await this.prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });

      const created = await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.auditService.record(
        {
          actorId: user.id,
          action: 'EMAIL_VERIFICATION_REQUESTED',
          entityType: 'EmailVerificationToken',
          entityId: created.id,
          metadata: { expiresAt: expiresAt.toISOString() },
        },
        tx,
      );

      return created;
    });

    await this.emailService.sendEmailVerification({
      to: user.email,
      token: rawToken,
      expiresInHours: EMAIL_VERIFICATION_TTL_HOURS,
      userId: user.id,
      tokenId: tokenRecord.id,
    });
  }

  private async createSession(user: User, meta: SessionMetadata): Promise<AuthResult> {
    const issued = await this.issueTokens(user);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(issued.refreshToken),
        expiresAt: new Date(Date.now() + issued.refreshMaxAgeMs),
        userAgent: meta.userAgent?.slice(0, 500),
        ipAddress: meta.ipAddress?.slice(0, 100),
      },
    });

    return {
      response: {
        accessToken: issued.accessToken,
        expiresIn: issued.accessExpiresIn,
        user: this.mapUser(user),
      },
      refreshToken: issued.refreshToken,
      refreshMaxAgeMs: issued.refreshMaxAgeMs,
    };
  }

  private async issueTokens(user: User): Promise<{
    accessToken: string;
    accessExpiresIn: string;
    refreshToken: string;
    refreshMaxAgeMs: number;
  }> {
    const accessSecret = this.getRequiredSecret('JWT_ACCESS_SECRET');
    const refreshSecret = this.getRequiredSecret('JWT_REFRESH_SECRET');
    const accessExpiresIn =
      this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? DEFAULT_ACCESS_EXPIRES_IN;
    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? DEFAULT_REFRESH_EXPIRES_IN;

    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    };

    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      jti: randomUUID(),
      type: 'refresh',
    };

    const accessMaxAgeMs = this.parseDurationToMs(accessExpiresIn);
    const refreshMaxAgeMs = this.parseDurationToMs(refreshExpiresIn);

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: accessSecret,
        expiresIn: Math.floor(accessMaxAgeMs / 1000),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: refreshSecret,
        expiresIn: Math.floor(refreshMaxAgeMs / 1000),
      }),
    ]);

    return {
      accessToken,
      accessExpiresIn,
      refreshToken,
      refreshMaxAgeMs,
    };
  }

  private getRequiredSecret(key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET'): string {
    const value = this.configService.get<string>(key);
    if (!value || value.length < 32) {
      throw new InternalServerErrorException(`Missing or invalid ${key} configuration`);
    }
    return value;
  }

  private async hashPassword(password: string): Promise<string> {
    return argon2Hash(password, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  private async verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2Verify(hash, password);
    } catch {
      return false;
    }
  }

  private getDummyHash(): Promise<string> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.hashPassword('dummy-password-for-timing-mitigation');
    }
    return this.dummyHashPromise;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private slugifyOrganizationName(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }

  private splitName(fullName: string): { firstName: string; lastName: string } {
    const trimmed = fullName.trim().replace(/\s+/g, ' ');
    const parts = trimmed.split(' ');
    const firstName = parts[0] ?? trimmed;
    const lastName = parts.slice(1).join(' ') || '';
    return { firstName, lastName };
  }

  private mapUser(user: User): AuthUser {
    const name = `${user.firstName} ${user.lastName}`.trim();
    return {
      id: user.id,
      name,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role as AuthUser['role'],
      status: user.status as AuthUser['status'],
      emailVerified: user.isVerified,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  private parseDurationToMs(duration: string): number {
    const match = /^(\d+)([smhd])$/.exec(duration.trim());
    if (!match) {
      return 7 * 24 * 60 * 60 * 1000;
    }
    const amount = Number(match[1]);
    const unit = match[2];
    switch (unit) {
      case 's':
        return amount * 1000;
      case 'm':
        return amount * 60 * 1000;
      case 'h':
        return amount * 60 * 60 * 1000;
      case 'd':
      default:
        return amount * 24 * 60 * 60 * 1000;
    }
  }
}
