import fs from 'node:fs';
import path from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import type { S3Config } from './types.js';

export async function uploadToS3(options: {
  config: S3Config;
  filePath: string;
}) {
  const { config, filePath } = options;
  const client = new S3Client({});
  const fileStream = fs.createReadStream(filePath);
  const key = path.posix.join(config.prefix, path.basename(filePath));

  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: fileStream,
      ContentType: 'video/mp4'
    })
  );

  const base = config.publicBaseUrl.replace(/\/$/, '');
  return `${base}/${key}`;
}
