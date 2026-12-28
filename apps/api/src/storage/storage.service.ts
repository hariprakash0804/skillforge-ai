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

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly localProvider: LocalStorageProvider,
    private readonly s3Provider: S3StorageProvider,
    private readonly scanner: ClamAvScannerService,
  ) {}

  getStatus(): {
    storageProvider: 'local' | 's3';
    storageConfigured: boolean;
    malwareScannerConfigured: boolean;
    malwareScanRequired: boolean;
  } {
    const provider = this.resolveProvider();
    return {
      storageProvider: provider.name,
      storageConfigured: provider.isConfigured(),
      malwareScannerConfigured: this.scanner.isConfigured(),
      malwareScanRequired: this.scanner.isRequired(),
    };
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
      return {
        mode: 'signed_url',
        url: signedUrl,
        expiresInSeconds,
        safeFileName: params.safeFileName,
        contentType: params.contentType,
      };
    }

    const content = await provider.getObject(params.objectKey);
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
