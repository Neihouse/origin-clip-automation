import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import type { PremiereConfig } from '../types.js';

export type PremiereJob = {
  projectPath: string;
  sequenceName: string;
  logoIntroSec: number;
  exportPresetPath: string;
  textLayerName: string;
  clipPath: string;
  exportPath: string;
  edl: { startSec: number; endSec: number };
  burnedInCaptions: boolean;
  captionText?: string;
};

export function runPremiereJob(job: PremiereJob, config: PremiereConfig, dataDir: string) {
  const jobsDir = path.join(dataDir, 'premiere_jobs');
  fs.mkdirSync(jobsDir, { recursive: true });

  const jobPath = path.join(jobsDir, `job-${Date.now()}-${path.basename(job.clipPath)}.json`);
  fs.writeFileSync(jobPath, JSON.stringify(job, null, 2));

  const scriptPath = path.resolve('scripts/premiere/run.jsx');
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Premiere script not found at ${scriptPath}`);
  }

  const osaCommand = `tell application "Adobe Premiere Pro" to do script file "${scriptPath}"`;
  const result = spawnSync('osascript', ['-e', osaCommand], {
    encoding: 'utf-8',
    env: {
      ...process.env,
      ORIGIN_JOB_PATH: jobPath
    }
  });

  if (result.status !== 0) {
    throw new Error(`Premiere automation failed: ${result.stderr || result.stdout}`);
  }

  return jobPath;
}
