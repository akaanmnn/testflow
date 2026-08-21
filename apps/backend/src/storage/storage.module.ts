import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalDiskStorage, S3Storage, Storage } from './storage.service';

@Global()
@Module({
  providers: [
    {
      provide: Storage,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get('STORAGE_DRIVER') === 's3'
          ? new S3Storage(config)
          : new LocalDiskStorage(config.get('STORAGE_DIR') ?? './storage'),
    },
  ],
  exports: [Storage],
})
export class StorageModule {}
