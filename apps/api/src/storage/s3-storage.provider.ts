import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'node:crypto';
import { buildContentDisposition } from './file-security';
import type { StorageProvider } from './storage.types';

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (ch) =>
    `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * S3-compatible private object storage adapter (Cloudflare R2, AWS S3, Backblaze B2, MinIO).
 * Uses Node crypto AWS SigV4 signing — zero heavy SDK dependencies.
 * Never sets public ACLs and only issues short-lived presigned GET URLs (60–900s).
 */
@Injectable()
export class S3StorageProvider implements StorageProvider {
  readonly name = 's3' as const;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.configService.get<string>('S3_BUCKET')?.trim() &&
        this.configService.get<string>('S3_ACCESS_KEY_ID')?.trim() &&
        this.configService.get<string>('S3_SECRET_ACCESS_KEY')?.trim(),
    );
  }

  async putObject(objectKey: string, content: Buffer, contentType: string): Promise<void> {
    const cfg = this.getConfig();
    const url = this.buildObjectUrl(cfg.endpoint, cfg.bucket, objectKey);
    const amzDate = this.formatAmzDate(new Date());
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(content);

    const headers: Record<string, string> = {
      host: url.host,
      'content-type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };

    const authorization = this.signHeaderRequest({
      method: 'PUT',
      canonicalUri: url.pathname,
      canonicalQuery: '',
      headers,
      payloadHash,
      amzDate,
      dateStamp,
      region: cfg.region,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    });

    const response = await fetch(url.toString(), {
      method: 'PUT',
      headers: {
        ...headers,
        Authorization: authorization,
      },
      body: new Uint8Array(content),
    });

    if (!response.ok) {
      throw new Error(`S3 putObject failed with HTTP ${response.status}`);
    }
  }

  async getObject(objectKey: string): Promise<Buffer> {
    const signedUrl = await this.getSignedDownloadUrl(
      objectKey,
      'download.bin',
      'application/octet-stream',
      120,
    );
    if (!signedUrl) {
      throw new Error('S3 storage provider is not configured');
    }
    const response = await fetch(signedUrl);
    if (!response.ok) {
      throw new Error(`S3 getObject failed with HTTP ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async deleteObject(objectKey: string): Promise<void> {
    const cfg = this.getConfig();
    const url = this.buildObjectUrl(cfg.endpoint, cfg.bucket, objectKey);
    const amzDate = this.formatAmzDate(new Date());
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex('');

    const headers: Record<string, string> = {
      host: url.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };

    const authorization = this.signHeaderRequest({
      method: 'DELETE',
      canonicalUri: url.pathname,
      canonicalQuery: '',
      headers,
      payloadHash,
      amzDate,
      dateStamp,
      region: cfg.region,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    });

    const response = await fetch(url.toString(), {
      method: 'DELETE',
      headers: { ...headers, Authorization: authorization },
    });

    if (!response.ok && response.status !== 404) {
      throw new Error(`S3 deleteObject failed with HTTP ${response.status}`);
    }
  }

  async getSignedDownloadUrl(
    objectKey: string,
    safeFileName: string,
    contentType: string,
    ttlSeconds?: number,
  ): Promise<string | null> {
    if (!this.isConfigured()) return null;

    const cfg = this.getConfig();
    const url = this.buildObjectUrl(cfg.endpoint, cfg.bucket, objectKey);
    const amzDate = this.formatAmzDate(new Date());
    const dateStamp = amzDate.slice(0, 8);
    const rawTtl = ttlSeconds ?? cfg.defaultSignedTtlSeconds;
    const clampedTtl = Math.min(Math.max(60, rawTtl), 900);
    const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

    const queryParams: Record<string, string> = {
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${cfg.accessKeyId}/${credentialScope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': String(clampedTtl),
      'X-Amz-SignedHeaders': 'host',
      'response-content-disposition': buildContentDisposition(safeFileName),
      'response-content-type': contentType,
    };

    const canonicalQuery = Object.keys(queryParams)
      .sort()
      .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
      .join('&');

    const canonicalRequest = [
      'GET',
      url.pathname,
      canonicalQuery,
      `host:${url.host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const signingKey = this.deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region);
    const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

    return `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }

  private getConfig() {
    const bucket = this.configService.get<string>('S3_BUCKET')?.trim();
    const accessKeyId = this.configService.get<string>('S3_ACCESS_KEY_ID')?.trim();
    const secretAccessKey = this.configService.get<string>('S3_SECRET_ACCESS_KEY')?.trim();
    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw new Error('S3 storage provider is not properly configured');
    }
    const region = this.configService.get<string>('S3_REGION')?.trim() || 'auto';
    const endpoint =
      this.configService.get<string>('S3_ENDPOINT')?.trim() ||
      `https://s3.${region}.amazonaws.com`;
    if (
      this.configService.get<string>('NODE_ENV') === 'production' &&
      !endpoint.startsWith('https://')
    ) {
      throw new Error('S3_ENDPOINT must use HTTPS in production');
    }
    const ttlRaw = Number(this.configService.get<string>('S3_SIGNED_URL_TTL_SECONDS') ?? 300);
    const defaultSignedTtlSeconds =
      Number.isFinite(ttlRaw) && ttlRaw >= 60 && ttlRaw <= 900 ? ttlRaw : 300;
    return { bucket, accessKeyId, secretAccessKey, region, endpoint, defaultSignedTtlSeconds };
  }

  private buildObjectUrl(endpoint: string, bucket: string, objectKey: string): URL {
    const cleanEndpoint = endpoint.replace(/\/+$/, '');
    const encodedKey = objectKey.split('/').map(encodeRfc3986).join('/');
    return new URL(`${cleanEndpoint}/${encodeRfc3986(bucket)}/${encodedKey}`);
  }

  private formatAmzDate(date: Date): string {
    return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  }

  private deriveSigningKey(secretAccessKey: string, dateStamp: string, region: string): Buffer {
    const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, 's3');
    return hmac(kService, 'aws4_request');
  }

  private signHeaderRequest(params: {
    method: string;
    canonicalUri: string;
    canonicalQuery: string;
    headers: Record<string, string>;
    payloadHash: string;
    amzDate: string;
    dateStamp: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
  }): string {
    const sortedKeys = Object.keys(params.headers)
      .map((k) => k.toLowerCase())
      .sort();
    const canonicalHeaders = sortedKeys
      .map((k) => `${k}:${params.headers[k].trim()}\n`)
      .join('');
    const signedHeaders = sortedKeys.join(';');
    const canonicalRequest = [
      params.method,
      params.canonicalUri,
      params.canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      params.payloadHash,
    ].join('\n');

    const credentialScope = `${params.dateStamp}/${params.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      params.amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const signingKey = this.deriveSigningKey(
      params.secretAccessKey,
      params.dateStamp,
      params.region,
    );
    const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

    return `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  }
}
