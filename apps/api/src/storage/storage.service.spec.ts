import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { apiEnvSchema } from '@skillforge/validation';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ClamAvScannerService } from './clamav-scanner.service';
import {
  buildContentDisposition,
  buildPrivateObjectKey,
  sanitizeFileName,
  validateUploadedDocument,
} from './file-security';
import { LocalStorageProvider } from './local-storage.provider';
import { S3StorageProvider } from './s3-storage.provider';
import { StorageService } from './storage.service';

const VALID_PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('sample resume body')]);
const VALID_DOCX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('docx bytes')]);
// Harmless standard EICAR antivirus test string
const EICAR_FIXTURE = Buffer.from(
  '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
);

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return { get: jest.fn((key: string) => values[key]) } as unknown as ConfigService;
}

describe('StorageModule — Security, Magic-Byte Validation & Fail-Closed Scanning', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'sf-storage-test-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('validates S3 and ClamAV production env config', () => {
    expect(apiEnvSchema.safeParse({ NODE_ENV: 'development', STORAGE_PROVIDER: 's3' }).success).toBe(
      false,
    );
    expect(
      apiEnvSchema.safeParse({
        NODE_ENV: 'development',
        STORAGE_PROVIDER: 's3',
        S3_BUCKET: 'sf-private',
        S3_ACCESS_KEY_ID: 'key-id',
        S3_SECRET_ACCESS_KEY: 'secret-key',
      }).success,
    ).toBe(true);
    expect(
      apiEnvSchema.safeParse({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@db:5432/sf',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
        CORS_ORIGIN: 'https://app.skillforge.test',
        MALWARE_SCAN_REQUIRED: 'true',
      }).success,
    ).toBe(false);
  });

  it('validates magic bytes, rejects spoofed MIME types, mismatched extensions, and oversized files', () => {
    expect(
      validateUploadedDocument({
        content: VALID_PDF,
        fileName: '../../evil resume.pdf',
        declaredMimeType: 'application/pdf',
      }).safeFileName,
    ).toBe('evil_resume.pdf');

    expect(
      validateUploadedDocument({
        content: VALID_DOCX,
        fileName: 'cv.docx',
        declaredMimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }).extension,
    ).toBe('docx');

    // Spoofed PDF containing plain HTML/script bytes
    expect(() =>
      validateUploadedDocument({
        content: Buffer.from('<script>alert(1)</script>'),
        fileName: 'resume.pdf',
        declaredMimeType: 'application/pdf',
      }),
    ).toThrow(BadRequestException);

    // Extension mismatch
    expect(() =>
      validateUploadedDocument({
        content: VALID_PDF,
        fileName: 'resume.exe',
        declaredMimeType: 'application/pdf',
      }),
    ).toThrow(BadRequestException);

    // Oversized file
    expect(() =>
      validateUploadedDocument({
        content: VALID_PDF,
        fileName: 'big.pdf',
        declaredMimeType: 'application/pdf',
        maxBytes: 10,
      }),
    ).toThrow(BadRequestException);
  });

  it('sanitizes filenames, Content-Disposition headers, and randomizes object keys', () => {
    expect(sanitizeFileName('..\\..\\dir/my\r\n"file".pdf')).toBe('my_file_.pdf');
    expect(buildContentDisposition('a"b\r\nc.pdf')).toBe('attachment; filename="a_b__c.pdf"');
    const k1 = buildPrivateObjectKey('resumes', 'user-1', 'pdf');
    const k2 = buildPrivateObjectKey('resumes', 'user-1', 'pdf');
    expect(k1).not.toBe(k2);
    expect(k1).toMatch(/^resumes\/user-1\/.+\.pdf$/);
  });

  it('blocks path traversal on LocalStorageProvider', async () => {
    const local = new LocalStorageProvider(makeConfig({ LOCAL_STORAGE_DIR: tempDir }));
    await expect(local.putObject('../escape.pdf', VALID_PDF)).rejects.toThrow(/traversal/i);
    await expect(local.getObject('../../etc/passwd')).rejects.toThrow(/traversal/i);
  });

  it('stores clean uploads privately and generates SHA-256 metadata', async () => {
    const cfg = makeConfig({
      NODE_ENV: 'test',
      STORAGE_PROVIDER: 'local',
      LOCAL_STORAGE_DIR: tempDir,
      MALWARE_SCAN_REQUIRED: 'false',
    });
    const service = new StorageService(
      cfg,
      new LocalStorageProvider(cfg),
      new S3StorageProvider(cfg),
      new ClamAvScannerService(cfg),
    );

    const stored = await service.storePrivateDocument({
      namespace: 'resumes',
      ownerId: 'cand-1',
      fileName: 'ada.pdf',
      declaredMimeType: 'application/pdf',
      content: VALID_PDF,
    });

    expect(stored.provider).toBe('local');
    expect(stored.scanStatus).toBe('SKIPPED_DEV');
    expect(stored.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.objectKey).toMatch(/^resumes\/cand-1\/.+\.pdf$/);
  });

  it('rejects EICAR-flagged files when scanner reports INFECTED', async () => {
    const cfg = makeConfig({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: 'local',
      LOCAL_STORAGE_DIR: tempDir,
      MALWARE_SCAN_REQUIRED: 'true',
      CLAMAV_HOST: 'clamav.internal',
    });
    const infectedScanner = {
      isRequired: () => true,
      isConfigured: () => true,
      scanBuffer: jest.fn().mockResolvedValue({ status: 'INFECTED', signature: 'Eicar-Signature' }),
    } as unknown as ClamAvScannerService;

    const service = new StorageService(
      cfg,
      new LocalStorageProvider(cfg),
      new S3StorageProvider(cfg),
      infectedScanner,
    );

    await expect(
      service.storePrivateDocument({
        namespace: 'resumes',
        ownerId: 'cand-1',
        fileName: 'eicar.pdf',
        declaredMimeType: 'application/pdf',
        content: EICAR_FIXTURE,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('fails closed (503) when malware scanning is required and ClamAV is unavailable', async () => {
    const cfg = makeConfig({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: 'local',
      LOCAL_STORAGE_DIR: tempDir,
      MALWARE_SCAN_REQUIRED: 'true',
    });
    const service = new StorageService(
      cfg,
      new LocalStorageProvider(cfg),
      new S3StorageProvider(cfg),
      new ClamAvScannerService(cfg),
    );

    await expect(
      service.storePrivateDocument({
        namespace: 'resumes',
        ownerId: 'cand-1',
        fileName: 'ada.pdf',
        declaredMimeType: 'application/pdf',
        content: VALID_PDF,
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('generates short-lived SigV4 presigned GET URLs with attachment disposition (never public)', async () => {
    const cfg = makeConfig({
      STORAGE_PROVIDER: 's3',
      S3_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
      S3_REGION: 'auto',
      S3_BUCKET: 'skillforge-private',
      S3_ACCESS_KEY_ID: 'test-access-key',
      S3_SECRET_ACCESS_KEY: 'test-secret-key',
      S3_SIGNED_URL_TTL_SECONDS: '300',
    });
    const s3 = new S3StorageProvider(cfg);
    const url = await s3.getSignedDownloadUrl(
      'resumes/cand-1/abc.pdf',
      'ada.pdf',
      'application/pdf',
      3600, // Should clamp to <= 900s
    );
    expect(url).toBeTruthy();
    expect(url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(url).toContain('X-Amz-Expires=900');
    expect(url).toContain('response-content-disposition=attachment');
    expect(url).not.toContain('test-secret-key');
  });

  it('blocks downloads for PENDING, SCANNING, INFECTED, and FAILED files and allows CLEAN', async () => {
    const cfg = makeConfig({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: 'local',
      LOCAL_STORAGE_DIR: tempDir,
      MALWARE_SCAN_REQUIRED: 'true',
    });
    const service = new StorageService(
      cfg,
      new LocalStorageProvider(cfg),
      new S3StorageProvider(cfg),
      new ClamAvScannerService(cfg),
    );

    expect(service.isDownloadPermitted('CLEAN')).toBe(true);
    expect(service.isDownloadPermitted('PENDING')).toBe(false);
    expect(service.isDownloadPermitted('SCANNING')).toBe(false);
    expect(service.isDownloadPermitted('INFECTED')).toBe(false);
    expect(service.isDownloadPermitted('FAILED')).toBe(false);
    expect(service.isDownloadPermitted('SKIPPED_DEV')).toBe(false);

    await expect(
      service.getDownloadDescriptor({
        objectKey: 'resumes/cand-1/x.pdf',
        safeFileName: 'x.pdf',
        contentType: 'application/pdf',
        scanStatus: 'PENDING',
      }),
    ).rejects.toThrow();

    await expect(
      service.getDownloadDescriptor({
        objectKey: 'resumes/cand-1/x.pdf',
        safeFileName: 'x.pdf',
        contentType: 'application/pdf',
        scanStatus: 'INFECTED',
      }),
    ).rejects.toThrow();
  });

  it('enforces zero-cost R2 free-tier storage cap, Class A ops cap, and production upload kill-switch', async () => {
    const capCfg = makeConfig({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: 's3',
      S3_BUCKET: 'skillforge-private',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
      CLAMAV_HOST: 'clamav.internal',
      STORAGE_ALLOW_PRODUCTION_UPLOADS: 'true',
      STORAGE_MAX_TOTAL_BYTES: '1000',
      STORAGE_WARN_THRESHOLD_PERCENT: '75',
      STORAGE_MAX_MONTHLY_CLASS_A_OPS: '10',
    });
    const capService = new StorageService(
      capCfg,
      new LocalStorageProvider(capCfg),
      new S3StorageProvider(capCfg),
      new ClamAvScannerService(capCfg),
    );

    expect(() => capService.assertUploadQuota(600, 200)).not.toThrow();
    expect(() => capService.assertUploadQuota(900, 200)).toThrow(ServiceUnavailableException);

    // Production without ClamAV disables uploads unconditionally (fail-closed)
    const noScannerCfg = makeConfig({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: 's3',
      STORAGE_ALLOW_PRODUCTION_UPLOADS: 'true',
    });
    const noScannerService = new StorageService(
      noScannerCfg,
      new LocalStorageProvider(noScannerCfg),
      new S3StorageProvider(noScannerCfg),
      new ClamAvScannerService(noScannerCfg),
    );
    expect(noScannerService.areProductionUploadsEnabled()).toBe(false);
    expect(() => noScannerService.assertUploadQuota(0, 10)).toThrow(ServiceUnavailableException);

    // Env validation blocks MALWARE_SCAN_REQUIRED=false and http:// S3_ENDPOINT in production
    expect(
      apiEnvSchema.safeParse({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@db:5432/sf',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
        CORS_ORIGIN: 'https://app.skillforge.test',
        MALWARE_SCAN_REQUIRED: 'false',
      }).success,
    ).toBe(false);
    expect(
      apiEnvSchema.safeParse({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@db:5432/sf',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
        CORS_ORIGIN: 'https://app.skillforge.test',
        STORAGE_PROVIDER: 's3',
        S3_BUCKET: 'sf-private',
        S3_ACCESS_KEY_ID: 'key',
        S3_SECRET_ACCESS_KEY: 'secret',
        S3_ENDPOINT: 'http://insecure.example',
      }).success,
    ).toBe(false);
  });

  it('rejects non-HTTPS S3_ENDPOINT in production', async () => {
    const insecureS3 = new S3StorageProvider(
      makeConfig({
        NODE_ENV: 'production',
        STORAGE_PROVIDER: 's3',
        S3_ENDPOINT: 'http://account.r2.cloudflarestorage.com',
        S3_BUCKET: 'skillforge-private',
        S3_ACCESS_KEY_ID: 'key',
        S3_SECRET_ACCESS_KEY: 'secret',
      }),
    );
    await expect(
      insecureS3.getSignedDownloadUrl('resumes/u/a.pdf', 'a.pdf', 'application/pdf'),
    ).rejects.toThrow(/HTTPS/i);
  });
});
