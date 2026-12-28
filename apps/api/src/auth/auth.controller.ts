import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service';
import type { AuthenticatedUser, SessionMetadata } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth-action.dto';
import {
  AuthResponseDto,
  MessageResponseDto,
  UserResponseDto,
} from './dto/auth-response.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import {
  OrganizationAuthResponseDto,
  OrganizationLoginResponseDto,
  OrganizationRegisterDto,
} from './dto/organization-auth.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

export const REFRESH_COOKIE_NAME = 'sf_refresh_token';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new candidate account' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'Account created and session issued' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const result = await this.authService.register(dto, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);
    return result.response;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Login successful' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const result = await this.authService.login(dto, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);
    return result.response;
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('organization/register')
  @ApiOperation({ summary: 'Register a new organization and its initial ORGANIZATION_ADMIN' })
  @ApiCreatedResponse({
    type: OrganizationAuthResponseDto,
    description: 'Organization and administrator account created',
  })
  @ApiConflictResponse({ description: 'Email or organization name is already registered' })
  async registerOrganization(
    @Body() dto: OrganizationRegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OrganizationAuthResponseDto> {
    const result = await this.authService.registerOrganization(dto, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);
    return result.response;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('organization/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate an organization member (admin, recruiter, or super admin)' })
  @ApiOkResponse({ type: OrganizationLoginResponseDto, description: 'Organization login successful' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  @ApiForbiddenResponse({ description: 'Account does not have organization member access' })
  async loginOrganization(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OrganizationLoginResponseDto> {
    const result = await this.authService.loginOrganization(dto, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);
    return result.response;
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Tokens rotated successfully' })
  @ApiForbiddenResponse({ description: 'Cross-origin request rejected by CSRF protection' })
  @ApiUnauthorizedResponse({ description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    this.assertTrustedOrigin(req);
    const token = this.extractRefreshCookie(req);
    try {
      const result = await this.authService.refresh(token, this.extractMeta(req));
      this.setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);
      return result.response;
    } catch (error) {
      this.clearRefreshCookie(res);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'Revoke current refresh token session and clear cookie' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiForbiddenResponse({ description: 'Cross-origin request rejected by CSRF protection' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageResponseDto> {
    this.assertTrustedOrigin(req);
    const token = this.extractRefreshCookie(req);
    await this.authService.logout(token);
    this.clearRefreshCookie(res);
    return { message: 'Logged out successfully' };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke all active refresh token sessions for the current user' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageResponseDto> {
    await this.authService.logoutAll(user.id);
    this.clearRefreshCookie(res);
    return { message: 'All sessions have been revoked' };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<UserResponseDto> {
    return this.authService.getMe(user.id);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request a single-use password reset link (anti-enumeration response)',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageResponseDto> {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset password using a valid single-use reset token and revoke existing sessions',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageResponseDto> {
    const result = await this.authService.resetPassword(dto.token, dto.newPassword);
    this.clearRefreshCookie(res);
    return result;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an email address using a single-use verification token' })
  @ApiOkResponse({ type: MessageResponseDto })
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<MessageResponseDto> {
    return this.authService.verifyEmail(dto.token);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend email verification link (anti-enumeration response)',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  async resendVerification(@Body() dto: ResendVerificationDto): Promise<MessageResponseDto> {
    return this.authService.resendEmailVerification(dto.email);
  }

  private getAllowedOrigins(): string[] {
    const raw = this.configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';
    return raw
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, '').toLowerCase())
      .filter((origin) => origin.length > 0 && origin !== '*');
  }

  /**
   * Defense-in-depth CSRF protection for cookie-authenticated endpoints.
   * Rejects requests whose Origin (or Referer origin) does not match CORS_ORIGIN.
   */
  private assertTrustedOrigin(req: Request): void {
    const allowed = this.getAllowedOrigins();
    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    if (typeof originHeader === 'string' && originHeader.length > 0) {
      const normalized = originHeader.trim().replace(/\/+$/, '').toLowerCase();
      if (!allowed.includes(normalized)) {
        throw new ForbiddenException('Untrusted request origin');
      }
      return;
    }

    if (typeof refererHeader === 'string' && refererHeader.length > 0) {
      try {
        const refererOrigin = new URL(refererHeader).origin.toLowerCase();
        if (!allowed.includes(refererOrigin)) {
          throw new ForbiddenException('Untrusted request origin');
        }
      } catch {
        throw new ForbiddenException('Untrusted request origin');
      }
    }
  }

  private extractMeta(req: Request): SessionMetadata {
    return {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    };
  }

  private extractRefreshCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const value = cookies?.[REFRESH_COOKIE_NAME];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  private buildCookieOptions(): CookieOptions {
    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';
    const cookieSecureEnv = this.configService.get<string>('COOKIE_SECURE');
    const sameSiteRaw = (this.configService.get<string>('COOKIE_SAME_SITE') ?? 'lax')
      .trim()
      .toLowerCase();
    const sameSite: 'lax' | 'strict' | 'none' =
      sameSiteRaw === 'strict' || sameSiteRaw === 'none' ? sameSiteRaw : 'lax';
    // Always enforce Secure cookies in production or whenever SameSite=None (browser requirement).
    const secure =
      nodeEnv === 'production' || sameSite === 'none' ? true : cookieSecureEnv === 'true';
    const domain = this.configService.get<string>('COOKIE_DOMAIN')?.trim();

    return {
      httpOnly: true,
      secure,
      sameSite,
      path: `/${this.configService.get<string>('API_PREFIX') ?? 'api/v1'}/auth`,
      ...(domain ? { domain } : {}),
    };
  }

  private setRefreshCookie(res: Response, token: string, maxAgeMs: number): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      ...this.buildCookieOptions(),
      maxAge: maxAgeMs,
    });
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, this.buildCookieOptions());
  }
}
