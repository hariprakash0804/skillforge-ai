import {
  BadRequestException,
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
import type { StorageProvider, StoredObjectMetadata } from './storage.types';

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
