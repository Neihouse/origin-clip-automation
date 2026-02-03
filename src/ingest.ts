import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import axios from 'axios';
import type { ClipRecord, OriginConfig } from './types.js';
import type { Db } from './db.js';
import { nowIso } from './utils/time.js';
import { fetchClips, getAppToken } from './twitch/client.js';

export function deriveMp4Url(thumbnailUrl: string) {
  const match = thumbnailUrl.match(/(.+)-preview-\d+x\d+\.jpg/);
  if (!match) {
    return null;
  }
  return `${match[1]}.mp4`;
}

async function downloadFile(url: string, dest: string) {
  const response = await axios.get(url, { responseType: 'stream' });
  await new Promise<void>((resolve, reject) => {
    const stream = fs.createWriteStream(dest);
    response.data.pipe(stream);
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });
}

function checksumFile(filePath: string) {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

export async function ingestClips(options: {
  config: OriginConfig;
  db?: Db;
  clientId: string;
  clientSecret: string;
  startedAt: string;
  endedAt: string;
  dryRun: boolean;
}) {
  const { config, db, clientId, clientSecret, startedAt, endedAt, dryRun } = options;
  const token = await getAppToken(clientId, clientSecret);
  const clips = await fetchClips({
    broadcasterId: config.broadcasterId,
    clientId,
    accessToken: token,
    startedAt,
    endedAt
  });

  const outputDir = path.join(config.dataDir, 'clips');
  fs.mkdirSync(outputDir, { recursive: true });

  const ingested: ClipRecord[] = [];

  for (const clip of clips) {
    const mp4Url = deriveMp4Url(clip.thumbnail_url);
    if (!mp4Url) {
      continue;
    }

    const localPath = path.join(outputDir, `${clip.id}.mp4`);

    if (!dryRun && fs.existsSync(localPath)) {
      // already downloaded
    } else if (!dryRun) {
      await downloadFile(mp4Url, localPath);
    }

    const checksum = dryRun && !fs.existsSync(localPath) ? '' : checksumFile(localPath);

    if (db) {
      const existing = db.prepare('SELECT clip_id, checksum FROM clips WHERE clip_id = ?').get(clip.id) as
        | { clip_id: string; checksum: string }
        | undefined;
      if (existing && existing.checksum === checksum) {
        continue;
      }

      const duplicate = db.prepare('SELECT clip_id FROM clips WHERE checksum = ?').get(checksum) as
        | { clip_id: string }
        | undefined;
      if (duplicate && duplicate.clip_id !== clip.id) {
        continue;
      }
    }

    const record: ClipRecord = {
      clipId: clip.id,
      createdAt: clip.created_at,
      views: clip.view_count,
      duration: clip.duration,
      title: clip.title ?? '',
      thumbnailUrl: clip.thumbnail_url,
      localPath,
      checksum
    };

    ingested.push(record);

    if (db && !dryRun) {
      db.prepare(
        `INSERT OR REPLACE INTO clips
        (clip_id, created_at, views, duration, title, thumbnail_url, local_path, checksum, ingested_at)
        VALUES (@clipId, @createdAt, @views, @duration, @title, @thumbnailUrl, @localPath, @checksum, @ingestedAt)`
      ).run({
        clipId: record.clipId,
        createdAt: record.createdAt,
        views: record.views,
        duration: record.duration,
        title: record.title,
        thumbnailUrl: record.thumbnailUrl,
        localPath: record.localPath,
        checksum: record.checksum,
        ingestedAt: nowIso(config.timezone)
      });
    }
  }

  return ingested;
}
