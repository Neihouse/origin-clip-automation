import fs from 'node:fs';
import path from 'node:path';
import type { EdlWindow, OriginConfig, ClipRecord } from './types.js';
import { analyzeAudio, bestWindow } from './audio/analyze.js';

const ANALYSIS_VERSION = 'v1';

export function computeEdlForClip(clip: ClipRecord, config: OriginConfig): EdlWindow {
  const duration = clip.duration;
  if (duration <= 15) {
    return {
      clipId: clip.clipId,
      startSec: 0,
      endSec: duration,
      analysisVersion: ANALYSIS_VERSION
    };
  }

  const samples = analyzeAudio(clip.localPath);
  const window = bestWindow(samples, duration);
  return {
    clipId: clip.clipId,
    startSec: window.startSec,
    endSec: window.endSec,
    analysisVersion: ANALYSIS_VERSION
  };
}

export function writeEdl(dataDir: string, edl: EdlWindow) {
  const dir = path.join(dataDir, 'edl');
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${edl.clipId}.json`);
  fs.writeFileSync(filePath, JSON.stringify(edl, null, 2));
  return filePath;
}
