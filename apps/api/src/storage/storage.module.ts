import { Global, Module } from '@nestjs/common';
import { ClamAvScannerService } from './clamav-scanner.service';
import { LocalStorageProvider } from './local-storage.provider';
import { S3StorageProvider } from './s3-storage.provider';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [StorageService, LocalStorageProvider, S3StorageProvider, ClamAvScannerService],
  exports: [StorageService, ClamAvScannerService],
})
export class StorageModule {}
