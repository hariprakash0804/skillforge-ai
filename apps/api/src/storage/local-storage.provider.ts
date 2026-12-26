import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { StorageProvider } from './storage.types';

/**
 * Private local filesystem storage adapter for development/testing.
 * Enforces canonical root-prefix checking to block path traversal attacks.
 * Files are written outside web public directories with owner-only permissions (0o600).
 */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  readonly name = 'local' as const;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return true;
  }

  private getRootDir(): string {
    const raw = this.configService.get<string>('LOCAL_STORAGE_DIR')?.trim();
    return path.resolve(raw || path.join(process.cwd(), 'uploads'));
  }

  private resolveSafePath(objectKey: string): string {
    const root = this.getRootDir();
    const target = path.resolve(root, objectKey);
    const normalizedRoot = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
    if (!target.startsWith(normalizedRoot)) {
      throw new Error('Invalid storage object key (path traversal blocked)');
    }
    return target;
  }

  async putObject(objectKey: string, content: Buffer): Promise<void> {
    const target = this.resolveSafePath(objectKey);
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, content, { mode: 0o600 });
  }

  async getObject(objectKey: string): Promise<Buffer> {
    const target = this.resolveSafePath(objectKey);
    return readFile(target);
  }

  async deleteObject(objectKey: string): Promise<void> {
    const target = this.resolveSafePath(objectKey);
    await rm(target, { force: true });
  }

  async getSignedDownloadUrl(): Promise<string | null> {
    // Local dev adapter streams files via authenticated API endpoints instead of signed URLs
    return null;
  }
}
