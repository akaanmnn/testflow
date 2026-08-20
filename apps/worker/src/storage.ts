/**
 * Worker depolama: backend ile aynı anahtar düzeni (ws/{workspaceId}/...).
 * local (dev) veya S3-uyumlu (prod). Backend'in Nest'e bağlı Storage servisi
 * yerine bağımsız ince bir kopya — worker'ın Nest'e bağımlı olmaması için.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';

export interface WorkerStorage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
}

export function createStorage(env = process.env): WorkerStorage {
  if (env.STORAGE_DRIVER === 's3') {
    const client = new S3Client({
      region: env.S3_REGION ?? 'us-east-1',
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(env.S3_ENDPOINT),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY ?? '',
        secretAccessKey: env.S3_SECRET_KEY ?? '',
      },
    });
    const bucket = env.S3_BUCKET ?? '';
    return {
      put: async (key, data, contentType) => {
        await client.send(
          new PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentType: contentType }),
        );
      },
    };
  }
  const dir = env.STORAGE_DIR ?? './storage';
  return {
    put: async (key, data) => {
      const file = path.join(dir, path.normalize(key).replace(/^([.][.][/\\])+/, ''));
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      await fs.promises.writeFile(file, data);
    },
  };
}
