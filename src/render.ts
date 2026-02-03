import path from 'node:path';
import fs from 'node:fs';
import type { ClipRecord, CopyRecord, EdlWindow, OriginConfig, RenderRecord } from './types.js';
import { runPremiereJob } from './premiere/index.js';
import { nowIso } from './utils/time.js';

async function waitForFile(filePath: string, timeoutMs = 10 * 60 * 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (fs.existsSync(filePath)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Export not found after timeout: ${filePath}`);
}

export async function renderClips(options: {
  config: OriginConfig;
  clips: ClipRecord[];
  edls: EdlWindow[];
  copy: CopyRecord[];
  burnedInCaptions: boolean;
}): Promise<RenderRecord[]> {
  const { config, clips, edls, copy, burnedInCaptions } = options;
  const exportsDir = path.join(config.dataDir, 'exports');
  fs.mkdirSync(exportsDir, { recursive: true });

  const edlMap = new Map(edls.map((edl) => [edl.clipId, edl]));
  const copyMap = new Map(copy.map((c) => [c.clipId, c]));

  const results: RenderRecord[] = [];
  for (const clip of clips) {
    const edl = edlMap.get(clip.clipId);
    if (!edl) {
      throw new Error(`Missing EDL for clip ${clip.clipId}`);
    }
    const copyRecord = copyMap.get(clip.clipId);
    const exportName = `${new Date().toISOString().slice(0, 10)}_origin_clip_${clip.clipId}.mp4`;
    const exportPath = path.join(exportsDir, exportName);

    const job = {
      projectPath: config.premiere.projectPath,
      sequenceName: config.premiere.sequenceName,
      logoIntroSec: config.premiere.logoIntroSec,
      exportPresetPath: config.premiere.exportPresetPath,
      textLayerName: config.premiere.textLayerName,
      clipPath: clip.localPath,
      exportPath,
      edl: { startSec: edl.startSec, endSec: edl.endSec },
      burnedInCaptions,
      captionText: burnedInCaptions ? copyRecord?.platformCaption : undefined
    };

    runPremiereJob(job, config.premiere, config.dataDir);
    await waitForFile(exportPath);

    results.push({
      clipId: clip.clipId,
      exportPath,
      exportedAt: nowIso(config.timezone)
    });
  }

  return results;
}
