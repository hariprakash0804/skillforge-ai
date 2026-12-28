import { ConfigService } from '@nestjs/config';
import { createServer, type Server, type Socket } from 'node:net';
import { ClamAvScannerService } from './clamav-scanner.service';

// Harmless standard EICAR antivirus test string
const EICAR_TEST_BUFFER = Buffer.from(
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
);

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return { get: jest.fn((key: string) => values[key]) } as unknown as ConfigService;
}

function startMockClamd(reply: (payload: Buffer) => string): Promise<{
  server: Server;
  port: number;
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const server = createServer((socket: Socket) => {
      const chunks: Buffer[] = [];
      let headerConsumed = false;
      socket.on('data', (data) => {
        let buf = data;
        if (!headerConsumed) {
          const idx = buf.indexOf(0);
          if (idx >= 0) {
            headerConsumed = true;
            buf = buf.subarray(idx + 1);
          }
        }
        chunks.push(buf);
        const combined = Buffer.concat(chunks);
        // Detect zero-length terminator at tail of INSTREAM
        if (combined.length >= 4 && combined.subarray(combined.length - 4).equals(Buffer.alloc(4))) {
          socket.end(reply(combined));
        }
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        server,
        port,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

describe('ClamAvScannerService (TCP INSTREAM protocol)', () => {
  it('returns CLEAN when clamd responds OK', async () => {
    const mock = await startMockClamd(() => 'stream: OK\0');
    try {
      const scanner = new ClamAvScannerService(
        makeConfig({
          NODE_ENV: 'production',
          MALWARE_SCAN_REQUIRED: 'true',
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: String(mock.port),
          CLAMAV_TIMEOUT_MS: '3000',
        }),
      );
      const result = await scanner.scanBuffer(Buffer.from('%PDF-1.7\nclean'));
      expect(result).toEqual({ status: 'CLEAN' });
    } finally {
      await mock.close();
    }
  });

  it('returns INFECTED with signature on EICAR FOUND response', async () => {
    const mock = await startMockClamd(() => 'stream: Eicar-Test-Signature FOUND\0');
    try {
      const scanner = new ClamAvScannerService(
        makeConfig({
          NODE_ENV: 'production',
          MALWARE_SCAN_REQUIRED: 'true',
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: String(mock.port),
          CLAMAV_TIMEOUT_MS: '3000',
        }),
      );
      const result = await scanner.scanBuffer(EICAR_TEST_BUFFER);
      expect(result).toEqual({
        status: 'INFECTED',
        signature: 'Eicar-Test-Signature',
      });
    } finally {
      await mock.close();
    }
  });

  it('returns ERROR on unexpected clamd response', async () => {
    const mock = await startMockClamd(() => 'MALFORMED_REPLY\0');
    try {
      const scanner = new ClamAvScannerService(
        makeConfig({
          NODE_ENV: 'production',
          MALWARE_SCAN_REQUIRED: 'true',
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: String(mock.port),
        }),
      );
      const result = await scanner.scanBuffer(Buffer.from('%PDF-1.7\ndata'));
      expect(result).toEqual({
        status: 'ERROR',
        reason: 'UNEXPECTED_SCANNER_RESPONSE',
      });
    } finally {
      await mock.close();
    }
  });

  it('fails closed with ERROR when clamd is unreachable', async () => {
    const scanner = new ClamAvScannerService(
      makeConfig({
        NODE_ENV: 'production',
        MALWARE_SCAN_REQUIRED: 'true',
        CLAMAV_HOST: '127.0.0.1',
        CLAMAV_PORT: '1', // unreachable port
        CLAMAV_TIMEOUT_MS: '1500',
      }),
    );
    const result = await scanner.scanBuffer(Buffer.from('%PDF-1.7\ndata'));
    expect(result).toEqual({
      status: 'ERROR',
      reason: 'SCANNER_UNAVAILABLE',
    });
  });

  it('returns ERROR when CLAMAV_HOST is omitted and scanning is required', async () => {
    const scanner = new ClamAvScannerService(
      makeConfig({
        NODE_ENV: 'production',
        MALWARE_SCAN_REQUIRED: 'true',
      }),
    );
    const result = await scanner.scanBuffer(Buffer.from('%PDF-1.7\ndata'));
    expect(result).toEqual({
      status: 'ERROR',
      reason: 'MALWARE_SCANNER_NOT_CONFIGURED',
    });
  });

  it('never silently skips malware scanning in production even if MALWARE_SCAN_REQUIRED=false', () => {
    const scanner = new ClamAvScannerService(
      makeConfig({
        NODE_ENV: 'production',
        MALWARE_SCAN_REQUIRED: 'false',
      }),
    );
    expect(scanner.isRequired()).toBe(true);
  });
});
