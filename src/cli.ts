import 'dotenv/config';
import path from 'node:path';
import { DateTime } from 'luxon';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import type { Db } from './db.js';
import { ingestClips } from './ingest.js';
import { scoreClips } from './scoring.js';
import { selectTopClips } from './select.js';
import { computeEdlForClip, writeEdl } from './edl.js';
import { generateCopy, loadVoiceRules } from './copy.js';
import { renderClips } from './render.js';
import { uploadToS3 } from './s3.js';
import { computeScheduleSlots } from './schedule/heuristics.js';
import { createScheduledReel } from './schedule/meta.js';
import { initManifest, writeManifest } from './manifest.js';
import { monthTargetFromArg, nowIso } from './utils/time.js';
import type { ClipRecord, CopyRecord, EdlWindow, Manifest, OriginConfig, SelectedClip } from './types.js';

function parseArgs(argv: string[]) {
  const args = new Map<string, string | boolean>();
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item.startsWith('--')) {
      const [key, value] = item.split('=');
      if (value !== undefined) {
        args.set(key, value);
      } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        args.set(item, argv[i + 1]);
        i++;
      } else {
        args.set(item, true);
      }
    }
  }
  return args;
}

function runIdFromNow(tz: string) {
  return DateTime.now().setZone(tz).toFormat('yyyyLLdd-HHmmss');
}

function requireEnv(key: string) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

function getLatestRunId(db: Db) {
  const row = db.prepare('SELECT run_id FROM runs ORDER BY started_at DESC LIMIT 1').get() as
    | { run_id: string }
    | undefined;
  return row?.run_id;
}

function getSelectedClips(db: Db, runId: string): SelectedClip[] {
  const rows = db
    .prepare(
      `SELECT c.clip_id as clipId, c.created_at as createdAt, c.views as views, c.duration as duration,
              c.title as title, c.thumbnail_url as thumbnailUrl, c.local_path as localPath, c.checksum as checksum,
              s.score as score, s.rank as rank
       FROM selections s
       JOIN clips c ON s.clip_id = c.clip_id
       WHERE s.run_id = ?
       ORDER BY s.rank ASC`
    )
    .all(runId) as SelectedClip[];
  return rows;
}

function getEdls(db: Db, clipIds: string[]): EdlWindow[] {
  if (clipIds.length === 0) return [];
  const placeholders = clipIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT clip_id as clipId, start_sec as startSec, end_sec as endSec, analysis_version as analysisVersion FROM edls WHERE clip_id IN (${placeholders})`)
    .all(...clipIds) as EdlWindow[];
  return rows;
}

function getRenderRecords(db: Db, clipIds: string[]) {
  if (clipIds.length === 0) return [];
  const placeholders = clipIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT clip_id as clipId, export_path as exportPath, exported_at as exportedAt FROM renders WHERE clip_id IN (${placeholders})`)
    .all(...clipIds) as { clipId: string; exportPath: string; exportedAt: string }[];
  return rows;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const configPath = (args.get('--config') as string | undefined) ?? 'config/origin.config.json';
  const config = loadConfig(configPath);

  const monthTarget = monthTargetFromArg(args.get('--month') as string | undefined, config.timezone);
  const dryRun = Boolean(args.get('--dry-run'));
  const renderOnly = Boolean(args.get('--render-only'));
  const scheduleOnly = Boolean(args.get('--schedule-only'));

  if (renderOnly && scheduleOnly) {
    throw new Error('Cannot use --render-only and --schedule-only together.');
  }

  const runId = runIdFromNow(config.timezone);
  const startedAt = nowIso(config.timezone);
  const manifest = initManifest(runId, monthTarget, config, startedAt);

  const db = dryRun ? undefined : openDb(config.dataDir);
  if (db && !dryRun) {
    db.prepare('INSERT INTO runs (run_id, started_at, month_target, status) VALUES (?, ?, ?, ?)').run(
      runId,
      startedAt,
      monthTarget,
      'running'
    );
  }

  try {
    let selectedClips: SelectedClip[] = [];
    let edls: EdlWindow[] = [];
    let copyRecords: CopyRecord[] = [];

    if (scheduleOnly || renderOnly) {
      if (!db) {
        throw new Error('render-only and schedule-only modes require a database');
      }
      const latestRunId = getLatestRunId(db);
      if (!latestRunId) {
        throw new Error('No previous run found to reuse selections');
      }
      selectedClips = getSelectedClips(db, latestRunId);
      manifest.selected = selectedClips;
    } else {
      const clientId = requireEnv('TWITCH_CLIENT_ID');
      const clientSecret = requireEnv('TWITCH_CLIENT_SECRET');

      const end = DateTime.now().setZone(config.timezone);
      const start = end.minus({ days: config.clipWindowDays });

      const ingested = await ingestClips({
        config,
        db,
        clientId,
        clientSecret,
        startedAt: start.toISO() ?? start.toString(),
        endedAt: end.toISO() ?? end.toString(),
        dryRun
      });

      manifest.ingested = ingested;

      const scored = scoreClips(ingested, config, startedAt);
      const scheduleSlots = computeScheduleSlots({
        monthTarget,
        timezone: config.timezone,
        fallbackSlots: config.fallbackScheduleSlots,
        blackoutDates: config.blackoutDates,
        nowIso: startedAt
      });

      if (scheduleSlots.length === 0) {
        manifest.warnings.push('No schedule slots found for target window.');
      }

      const selected = selectTopClips({
        scored,
        config,
        targetCount: scheduleSlots.length
      });

      if (selected.length < scheduleSlots.length) {
        manifest.warnings.push(`Clip shortfall: selected ${selected.length} of ${scheduleSlots.length} slots.`);
      }

      selectedClips = selected;
      manifest.selected = selected;

      if (db && !dryRun) {
        for (const clip of selected) {
          db.prepare('INSERT OR REPLACE INTO selections (run_id, clip_id, score, rank) VALUES (?, ?, ?, ?)').run(
            runId,
            clip.clipId,
            clip.score,
            clip.rank
          );
        }
      }
    }

    const voiceRules = loadVoiceRules(config.voiceRulesPath);
    if (voiceRules.approvedPhrases.length === 0 && voiceRules.standardCtas.length === 0) {
      manifest.warnings.push(`Voice rules not found or empty at ${config.voiceRulesPath}`);
    }
    if (!scheduleOnly) {
      if (dryRun) {
        edls = selectedClips.map((clip) => ({
          clipId: clip.clipId,
          startSec: 0,
          endSec: Math.min(clip.duration, 15),
          analysisVersion: 'dry-run'
        }));
      } else {
        edls = selectedClips.map((clip) => computeEdlForClip(clip, config));
        for (const edl of edls) {
          writeEdl(config.dataDir, edl);
          if (db) {
            db.prepare('INSERT OR REPLACE INTO edls (clip_id, start_sec, end_sec, analysis_version) VALUES (?, ?, ?, ?)').run(
              edl.clipId,
              edl.startSec,
              edl.endSec,
              edl.analysisVersion
            );
          }
        }
      }
      manifest.edl = edls;

      copyRecords = selectedClips.map((clip) => generateCopy(clip, config, voiceRules));
      manifest.copy = copyRecords;
    } else if (db) {
      edls = getEdls(db, selectedClips.map((clip) => clip.clipId));
      manifest.edl = edls;
      copyRecords = selectedClips.map((clip) => generateCopy(clip, config, voiceRules));
      manifest.copy = copyRecords;
    }

    if (!scheduleOnly && !dryRun) {
      const renders = await renderClips({
        config,
        clips: selectedClips,
        edls,
        copy: copyRecords,
        burnedInCaptions: false
      });

      manifest.renders = renders;
      if (db && !dryRun) {
        for (const render of renders) {
          db.prepare('INSERT OR REPLACE INTO renders (clip_id, export_path, exported_at) VALUES (?, ?, ?)').run(
            render.clipId,
            render.exportPath,
            render.exportedAt
          );
        }
      }
    } else if (db && !dryRun) {
      manifest.renders = getRenderRecords(db, selectedClips.map((clip) => clip.clipId));
    }

    const shouldSchedule = scheduleOnly || !renderOnly;
    if (shouldSchedule) {
      const scheduleSlots = computeScheduleSlots({
        monthTarget,
        timezone: config.timezone,
        fallbackSlots: config.fallbackScheduleSlots,
        blackoutDates: config.blackoutDates,
        nowIso: startedAt
      });

      const schedules = [] as Manifest['schedules'];
      const accessToken = dryRun ? '' : requireEnv('META_ACCESS_TOKEN');
      const igUserId = dryRun ? '' : requireEnv('META_IG_USER_ID');

      for (let i = 0; i < selectedClips.length; i++) {
        const clip = selectedClips[i];
        const slot = scheduleSlots[i];
        if (!slot) {
          break;
        }

        const copyRecord = copyRecords.find((c) => c.clipId === clip.clipId);
        const caption = copyRecord ? `${copyRecord.platformCaption}\n\n${copyRecord.ctaLine}` : config.defaultCTA;

        if (dryRun) {
          schedules.push({
            clipId: clip.clipId,
            scheduledTime: slot.scheduledTime,
            igMediaId: 'dry-run',
            status: 'dry-run'
          });
          continue;
        }

        const render = manifest.renders.find((r) => r.clipId === clip.clipId);
        if (!render) {
          throw new Error(`Missing render for clip ${clip.clipId}`);
        }

        const videoUrl = await uploadToS3({ config: config.s3, filePath: render.exportPath });
        const result = await createScheduledReel({
          igUserId,
          accessToken,
          videoUrl,
          caption,
          scheduledTime: slot.scheduledTime
        });

        schedules.push({
          clipId: clip.clipId,
          scheduledTime: slot.scheduledTime,
          igMediaId: result.mediaId,
          status: 'scheduled'
        });

        if (db) {
          db.prepare('INSERT OR REPLACE INTO schedules (clip_id, scheduled_time, ig_media_id, status) VALUES (?, ?, ?, ?)').run(
            clip.clipId,
            slot.scheduledTime,
            result.mediaId,
            'scheduled'
          );
        }
      }

      manifest.schedules = schedules;
    }

    manifest.endedAt = nowIso(config.timezone);
    if (db && !dryRun) {
      db.prepare('UPDATE runs SET ended_at = ?, status = ? WHERE run_id = ?').run(
        manifest.endedAt,
        'completed',
        runId
      );
    }

    const manifestPath = writeManifest(config.dataDir, manifest);
    console.log(`Manifest written: ${path.resolve(manifestPath)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    manifest.errors.push(message);
    manifest.endedAt = nowIso(config.timezone);
    if (db && !dryRun) {
      db.prepare('UPDATE runs SET ended_at = ?, status = ? WHERE run_id = ?').run(
        manifest.endedAt,
        'failed',
        runId
      );
    }
    const manifestPath = writeManifest(config.dataDir, manifest);
    console.error(`Run failed. Manifest written: ${path.resolve(manifestPath)}`);
    throw error;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
