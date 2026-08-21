import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Depolama soyutlaması: başarısız adım ekran görüntüleri + file-tipi test verisi.
 * - STORAGE_DRIVER=s3 → S3-uyumlu obje depolama (AWS S3, MinIO, R2; S3_ENDPOINT ile)
 * - STORAGE_DRIVER=local (varsayılan) → geliştirme/test için disk
 * Anahtarlar her zaman `ws/{workspaceId}/...` önekiyle üretilir; servis dışına
 * çıkan her okuma bu önek üzerinden tenant kontrolünden geçer.
 */
export abstract class Storage {
  abstract put(key: string, data: Buffer, contentType: string): Promise<void>;
  abstract get(key: string): Promise<{ data: Buffer; contentType: string }>;
}

@Injectable()
export class LocalDiskStorage extends Storage {
  constructor(private readonly dir: string) {
    super();
  }
  private p(key: string) {
    const safe = path.normalize(key).replace(/^([.][.][/\\])+/, '');
    return path.join(this.dir, safe);
  }
  async put(key: string, data: Buffer): Promise<void> {
    const file = this.p(key);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, data);
  }
  async get(key: string): Promise<{ data: Buffer; contentType: string }> {
    const data = await fs.promises.readFile(this.p(key));
    return { data, contentType: guessType(key) };
  }
}

@Injectable()
export class S3Storage extends Storage {
  private client: S3Client;
  private bucket: string;
  constructor(config: ConfigService) {
    super();
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    this.client = new S3Client({
      region: config.get('S3_REGION') ?? 'us-east-1',
      endpoint: config.get('S3_ENDPOINT') || undefined,
      forcePathStyle: Boolean(config.get('S3_ENDPOINT')), // MinIO/R2 uyumu
      credentials: {
        accessKeyId: config.getOrThrow('S3_ACCESS_KEY'),
        secretAccessKey: config.getOrThrow('S3_SECRET_KEY'),
      },
    });
  }
  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data, ContentType: contentType }),
    );
  }
  async get(key: string): Promise<{ data: Buffer; contentType: string }> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    const data = Buffer.from(await res.Body!.transformToByteArray());
    return { data, contentType: res.ContentType ?? guessType(key) };
  }
}

export function guessType(key: string): string {
  const ext = path.extname(key).toLowerCase();
  const map: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.pdf': 'application/pdf',
    '.csv': 'text/csv',
    '.txt': 'text/plain',
    '.json': 'application/json',
  };
  return map[ext] ?? 'application/octet-stream';
}
