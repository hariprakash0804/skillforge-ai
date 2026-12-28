import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createConnection } from 'node:net';
import type { MalwareScanResult } from './storage.types';

const CHUNK_SIZE = 64 * 1024;

/**
 * ClamAV clamd TCP INSTREAM malware scanner client (zero extra npm dependencies).
 * Fail-closed invariant: when MALWARE_SCAN_REQUIRED=true (default in production),
 * an unreachable scanner returns ERROR and blocks uploads/downloads.
 */
@Injectable()
export class ClamAvScannerService {
  private readonly logger = new Logger(ClamAvScannerService.name);

  constructor(private readonly configService: ConfigService) {}

  isRequired(): boolean {
    // Production ALWAYS requires malware scanning — never silently skip in prod.
    if (this.configService.get<string>('NODE_ENV') === 'production') {
      return true;
    }
    const raw = this.configService.get<string>('MALWARE_SCAN_REQUIRED');
    if (raw === 'true') return true;
    return false;
  }

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('CLAMAV_HOST')?.trim());
  }

  async scanBuffer(content: Buffer): Promise<MalwareScanResult> {
    const host = this.configService.get<string>('CLAMAV_HOST')?.trim();
    if (!host) {
      if (this.isRequired()) {
        return {
          status: 'ERROR',
          reason: 'MALWARE_SCANNER_NOT_CONFIGURED',
        };
      }
      return {
        status: 'SKIPPED_DEV',
        reason: 'CLAMAV_HOST not configured in non-production environment',
      };
    }

    const port = Number(this.configService.get<string>('CLAMAV_PORT') ?? 3310);
    const timeoutMs = Number(this.configService.get<string>('CLAMAV_TIMEOUT_MS') ?? 10_000);

    try {
      const response = await this.sendInstream(
        host,
        Number.isFinite(port) && port > 0 ? port : 3310,
        content,
        Number.isFinite(timeoutMs) && timeoutMs >= 1000 ? timeoutMs : 10_000,
      );

      if (/:\s*OK\b/i.test(response)) {
        return { status: 'CLEAN' };
      }

      const foundMatch = /:\s*(.+?)\s+FOUND\b/i.exec(response);
      if (foundMatch) {
        this.logger.warn(`Malware signature detected: ${foundMatch[1]}`);
        return {
          status: 'INFECTED',
          signature: foundMatch[1],
        };
      }

      return {
        status: 'ERROR',
        reason: 'UNEXPECTED_SCANNER_RESPONSE',
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'ClamAV connection failed';
      this.logger.error(`ClamAV scan error: ${msg}`);
      return {
        status: 'ERROR',
        reason: 'SCANNER_UNAVAILABLE',
      };
    }
  }

  private sendInstream(
    host: string,
    port: number,
    content: Buffer,
    timeoutMs: number,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const socket = createConnection({ host, port });
      let response = '';
      let settled = false;

      const finish = (err?: Error, value?: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) reject(err);
        else resolve(value ?? '');
      };

      socket.setTimeout(timeoutMs, () => finish(new Error('ClamAV scan timed out')));
      socket.on('error', (err) => finish(err));

      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        let offset = 0;
        while (offset < content.length) {
          const chunk = content.subarray(offset, offset + CHUNK_SIZE);
          const len = Buffer.alloc(4);
          len.writeUInt32BE(chunk.length, 0);
          socket.write(len);
          socket.write(chunk);
          offset += CHUNK_SIZE;
        }
        socket.write(Buffer.alloc(4)); // zero-length terminator
      });

      socket.on('data', (data) => {
        response += data.toString('utf8');
        if (response.includes('\0') || response.includes('\n')) {
          finish(undefined, response.replace(/\0/g, '').trim());
        }
      });

      socket.on('end', () => finish(undefined, response.replace(/\0/g, '').trim()));
    });
  }
}
