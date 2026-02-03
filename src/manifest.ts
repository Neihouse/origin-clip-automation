import fs from 'node:fs';
import path from 'node:path';
import type { Manifest, OriginConfig } from './types.js';

export function initManifest(runId: string, monthTarget: string, config: OriginConfig, startedAt: string): Manifest {
  return {
    runId,
    startedAt,
    monthTarget,
    configSnapshot: config,
    ingested: [],
    selected: [],
    edl: [],
    copy: [],
    renders: [],
    schedules: [],
    warnings: [],
    errors: []
  };
}

export function writeManifest(dataDir: string, manifest: Manifest) {
  const dir = path.join(dataDir, 'manifests');
  fs.mkdirSync(dir, { recursive: true });
  const filename = `run-${manifest.runId}.json`;
  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2));
  return filePath;
}
