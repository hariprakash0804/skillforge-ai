import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ClamAvScannerService } from './clamav-scanner.service';
import {
  buildPrivateObjectKey,
  DEFAULT_MAX_UPLOAD_BYTES,
  validateUploadedDocument,
} from './file-security';
import { LocalStorageProvider } from './local-storage.provider';
import { S3StorageProvider } from './s3-storage.provider';
import type {
  DownloadDescriptor,
  MalwareScanStatus,
  StorageProvider,
  StoredObjectMetadata,
} from './storage.types';

// Zero-cost Cloudflare R2 Standard safeguards (free tier: 10 GB-mo, 1M Class A, 10M Class B, $0 egress).
export const DEFAULT_MAX_TOTAL_STORAGE_BYTES = 8 * 1024 * 1024 * 1024; // 8 GiB soft ceiling (80% of 10 GB free)
export const DEFAULT_WARN_THRESHOLD_PERCENT = 75;
export const DEFAULT_MAX_MONTHLY_CLASS_A_OPS = 800_000;
export const DEFAULT_MAX_MONTHLY_CLASS_B_OPS = 8_000_000;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private opsMonth = new Date().toISOString().slice(0, 7);
  private monthlyClassAOps = 0;
  private monthlyClassBOps = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly localProvider: LocalStorageProvider,
    private readonly s3Provider: S3StorageProvider,
    private readonly scanner: ClamAvScannerService,
  ) {}

  private rotateOpsWindowIfNeeded(): void {
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (this.opsMonth !== currentMonth) {
      this.opsMonth = currentMonth;
      this.monthlyClassAOps = 0;
      this.monthlyClassBOps = 0;
    }
  }

  private getQuotaConfig() {
    const maxTotalRaw = Number(this.configService.get<string>('STORAGE_MAX_TOTAL_BYTES'));
    const warnRaw = Number(this.configService.get<string>('STORAGE_WARN_THRESHOLD_PERCENT'));
    const maxARaw = Number(this.configService.get<string>('STORAGE_MAX_MONTHLY_CLASS_A_OPS'));
    const maxBRaw = Number(this.configService.get<string>('STORAGE_MAX_MONTHLY_CLASS_B_OPS'));
    return {
      maxTotalBytes:
        Number.isFinite(maxTotalRaw) && maxTotalRaw > 0
          ? maxTotalRaw
          : DEFAULT_MAX_TOTAL_STORAGE_BYTES,
      warnThresholdPercent:
        Number.isFinite(warnRaw) && warnRaw >= 1 && warnRaw <= 99
          ? warnRaw
          : DEFAULT_WARN_THRESHOLD_PERCENT,
      maxMonthlyClassAOps:
        Number.isFinite(maxARaw) && maxARaw > 0
          ? maxARaw
          : DEFAULT_MAX_MONTHLY_CLASS_A_OPS,
      maxMonthlyClassBOps:
        Number.isFinite(maxBRaw) && maxBRaw > 0
          ? maxBRaw
          : DEFAULT_MAX_MONTHLY_CLASS_B_OPS,
    };
  }

  areProductionUploadsEnabled(): boolean {
    if (this.configService.get<string>('NODE_ENV') !== 'production') {
      return true;
    }
    if (this.configService.get<string>('STORAGE_ALLOW_PRODUCTION_UPLOADS') === 'false') {
      return false;
    }
    // Fail closed if Render/production cannot reach a configured malware scanner
    return this.scanner.isConfigured();
  }

  getStatus(): {
    storageProvider: 'local' | 's3';
    storageConfigured: boolean;
    malwareScannerConfigured: boolean;
    malwareScanRequired: boolean;
    productionUploadsEnabled: boolean;
    usage: {
      month: string;
      monthlyClassAOps: number;
      monthlyClassBOps: number;
      maxMonthlyClassAOps: number;
      maxMonthlyClassBOps: number;
      maxTotalBytes: number;
      warnThresholdPercent: number;
    };
  } {
    this.rotateOpsWindowIfNeeded();
    const provider = this.resolveProvider();
    const quota = this.getQuotaConfig();
    return {
      storageProvider: provider.name,
      storageConfigured: provider.isConfigured(),
      malwareScannerConfigured: this.scanner.isConfigured(),
      malwareScanRequired: this.scanner.isRequired(),
      productionUploadsEnabled: this.areProductionUploadsEnabled(),
      usage: {
        month: this.opsMonth,
        monthlyClassAOps: this.monthlyClassAOps,
        monthlyClassBOps: this.monthlyClassBOps,
        maxMonthlyClassAOps: quota.maxMonthlyClassAOps,
        maxMonthlyClassBOps: quota.maxMonthlyClassBOps,
        maxTotalBytes: quota.maxTotalBytes,
        warnThresholdPercent: quota.warnThresholdPercent,
      },
    };
  }

  /**
   * Enforces zero-cost Cloudflare R2 Standard free-tier guardrails before storing an object.
   * Logs a warning when reaching the soft threshold and blocks writes before exceeding the cap.
   */
  assertUploadQuota(currentTotalBytes: number, incomingBytes: number): void {
    this.rotateOpsWindowIfNeeded();
    const quota = this.getQuotaConfig();

    if (!this.areProductionUploadsEnabled()) {
      throw new ServiceUnavailableException(
        'File uploads are disabled in production until a secure malware scanner is connected.',
      );
    }

    if (this.monthlyClassAOps + 1 > quota.maxMonthlyClassAOps) {
      this.logger.warn(
        `Blocked upload: monthly Class A ops safeguard reached (${this.monthlyClassAOps}/${quota.maxMonthlyClassAOps})`,
      );
      throw new ServiceUnavailableException(
        'File uploads temporarily paused to stay within the free-tier storage operation allowance.',
      );
    }

    const projected = Math.max(0, currentTotalBytes) + Math.max(0, incomingBytes);
    if (projected > quota.maxTotalBytes) {
      this.logger.warn(
        `Blocked upload: projected storage ${projected} bytes exceeds free-tier cap ${quota.maxTotalBytes} bytes`,
      );
      throw new ServiceUnavailableException(
        'File uploads temporarily paused to stay within the free-tier storage capacity allowance.',
      );
    }

    const usagePercent = Math.round((projected / quota.maxTotalBytes) * 100);
    if (usagePercent >= quota.warnThresholdPercent) {
      this.logger.warn(
        `Storage usage approaching free-tier cap: ${usagePercent}% (${projected}/${quota.maxTotalBytes} bytes)`,
      );
    }
  }

  /**
   * Validates size/extension/signature, runs malware scan (fail-closed),
   * computes SHA-256 digest, and persists under a randomized tenant-scoped key.
   */
  async storePrivateDocument(params: {
    namespace: string;
    ownerId: string;
    fileName: string;
    declaredMimeType: string;
    content: Buffer;
  }): Promise<StoredObjectMetadata> {
    const maxBytesRaw = Number(this.configService.get<string>('MAX_UPLOAD_BYTES'));
    const maxBytes =
      Number.isFinite(maxBytesRaw) && maxBytesRaw > 0
        ? maxBytesRaw
        : DEFAULT_MAX_UPLOAD_BYTES;

    const validated = validateUploadedDocument({
      content: params.content,
      fileName: params.fileName,
      declaredMimeType: params.declaredMimeType,
      maxBytes,
    });

    if (
      this.configService.get<string>('NODE_ENV') === 'production' &&
      this.configService.get<string>('STORAGE_ALLOW_PRODUCTION_UPLOADS') === 'false'
    ) {
      throw new ServiceUnavailableException(
        'File uploads are disabled in production (STORAGE_ALLOW_PRODUCTION_UPLOADS=false).',
      );
    }

    this.rotateOpsWindowIfNeeded();
    const quota = this.getQuotaConfig();
    if (this.monthlyClassAOps + 1 > quota.maxMonthlyClassAOps) {
      throw new ServiceUnavailableException(
        'File uploads temporarily paused to stay within the free-tier storage operation allowance.',
      );
    }

    const scanResult = await this.scanner.scanBuffer(params.content);
    if (scanResult.status === 'INFECTED') {
      this.logger.warn(
        `Rejected infected upload namespace=${params.namespace} owner=${params.ownerId} sig=${scanResult.signature ?? 'unknown'}`,
      );
      throw new BadRequestException(
        'Upload rejected: file failed malware security inspection.',
      );
    }

    if (scanResult.status === 'ERROR' && this.scanner.isRequired()) {
      throw new ServiceUnavailableException(
        'Upload temporarily unavailable because malware scanning is offline.',
      );
    }

    const provider = this.resolveProvider();
    if (!provider.isConfigured()) {
      throw new ServiceUnavailableException('Private file storage provider is not configured.');
    }

    const objectKey = buildPrivateObjectKey(
      params.namespace,
      params.ownerId,
      validated.extension,
    );
    const sha256 = createHash('sha256').update(params.content).digest('hex');

    await provider.putObject(objectKey, params.content, validated.verifiedMimeType);
    this.monthlyClassAOps += 1;

    return {
      objectKey,
      provider: provider.name,
      sizeBytes: params.content.length,
      sha256,
      contentType: validated.verifiedMimeType,
      scanStatus: scanResult.status,
      safeFileName: validated.safeFileName,
    };
  }

  isDownloadPermitted(scanStatus: MalwareScanStatus): boolean {
    if (scanStatus === 'CLEAN') return true;
    if (scanStatus === 'SKIPPED_DEV' && !this.scanner.isRequired()) return true;
    return false;
  }

  assertDownloadPermitted(scanStatus: MalwareScanStatus): void {
    if (this.isDownloadPermitted(scanStatus)) return;
    if (scanStatus === 'INFECTED') {
      throw new ForbiddenException('Download blocked: file failed malware inspection.');
    }
    if (scanStatus === 'PENDING' || scanStatus === 'SCANNING') {
      throw new ConflictException('File is still awaiting malware scan completion.');
    }
    throw new ServiceUnavailableException(
      'File download blocked until malware scanning succeeds.',
    );
  }

  async getPrivateObject(objectKey: string): Promise<Buffer> {
    return this.resolveProvider().getObject(objectKey);
  }

  async getDownloadDescriptor(params: {
    objectKey: string;
    safeFileName: string;
    contentType: string;
    scanStatus: MalwareScanStatus;
    ttlSeconds?: number;
  }): Promise<DownloadDescriptor> {
    this.assertDownloadPermitted(params.scanStatus);
    this.rotateOpsWindowIfNeeded();
    const quota = this.getQuotaConfig();
    if (this.monthlyClassBOps + 1 > quota.maxMonthlyClassBOps) {
      this.logger.warn(
        `Blocked download: monthly Class B ops safeguard reached (${this.monthlyClassBOps}/${quota.maxMonthlyClassBOps})`,
      );
      throw new ServiceUnavailableException(
        'File downloads temporarily paused to stay within the free-tier read operation allowance.',
      );
    }

    const provider = this.resolveProvider();
    const ttlRaw = Number(this.configService.get<string>('S3_SIGNED_URL_TTL_SECONDS') ?? 300);
    const defaultTtl = Number.isFinite(ttlRaw) && ttlRaw >= 60 && ttlRaw <= 900 ? ttlRaw : 300;
    const expiresInSeconds = Math.min(Math.max(60, params.ttlSeconds ?? defaultTtl), 900);

    const signedUrl = await provider.getSignedDownloadUrl(
      params.objectKey,
      params.safeFileName,
      params.contentType,
      expiresInSeconds,
    );
    if (signedUrl) {
      this.monthlyClassBOps += 1;
      return {
        mode: 'signed_url',
        url: signedUrl,
        expiresInSeconds,
        safeFileName: params.safeFileName,
        contentType: params.contentType,
      };
    }

    const content = await provider.getObject(params.objectKey);
    this.monthlyClassBOps += 1;
    return {
      mode: 'stream',
      content,
      safeFileName: params.safeFileName,
      contentType: params.contentType,
    };
  }

  async getSignedDownloadUrl(
    objectKey: string,
    safeFileName: string,
    contentType: string,
    ttlSeconds?: number,
  ): Promise<string | null> {
    return this.resolveProvider().getSignedDownloadUrl(
      objectKey,
      safeFileName,
      contentType,
      ttlSeconds,
    );
  }

  async deletePrivateObject(objectKey: string): Promise<void> {
    return this.resolveProvider().deleteObject(objectKey);
  }

  private resolveProvider(): StorageProvider {
    const mode = this.configService.get<string>('STORAGE_PROVIDER')?.trim().toLowerCase();
    return mode === 's3' ? this.s3Provider : this.localProvider;
  }
}
