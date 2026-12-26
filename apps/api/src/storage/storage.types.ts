export type MalwareScanStatus = 'CLEAN' | 'INFECTED' | 'ERROR' | 'SKIPPED_DEV';

export interface MalwareScanResult {
  status: MalwareScanStatus;
  signature?: string;
  reason?: string;
}

export interface StoredObjectMetadata {
  objectKey: string;
  provider: 'local' | 's3';
  sizeBytes: number;
  sha256: string;
  contentType: string;
  scanStatus: MalwareScanStatus;
  safeFileName: string;
}

export interface StorageProvider {
  readonly name: 'local' | 's3';
  isConfigured(): boolean;
  putObject(objectKey: string, content: Buffer, contentType: string): Promise<void>;
  getObject(objectKey: string): Promise<Buffer>;
  deleteObject(objectKey: string): Promise<void>;
  getSignedDownloadUrl(
    objectKey: string,
    safeFileName: string,
    contentType: string,
    ttlSeconds?: number,
  ): Promise<string | null>;
}
