import { spawnSync } from 'node:child_process';

export type EnergySample = {
  time: number;
  rmsDb: number;
  energy: number;
};

const SILENCE_DB = -45;
const WINDOW_SEC = 15;
const STEP_SEC = 0.5;

export function analyzeAudio(filePath: string) {
  const args = [
    '-i',
    filePath,
    '-af',
    `astats=metadata=1:reset=${STEP_SEC}`,
    '-f',
    'null',
    '-'
  ];

  const result = spawnSync('ffmpeg', args, { encoding: 'utf-8' });
  const stderr = result.stderr || '';

  const lines = stderr.split(/\r?\n/);
  const samples: EnergySample[] = [];
  let currentTime: number | null = null;

  for (const line of lines) {
    const timeMatch = line.match(/pts_time:([0-9.]+)/);
    if (timeMatch) {
      currentTime = Number(timeMatch[1]);
      continue;
    }
    const rmsMatch = line.match(/RMS level dB:\s*(-?\d+(?:\.\d+)?|inf|-inf)/i);
    if (rmsMatch && currentTime !== null) {
      const value = rmsMatch[1];
      const rmsDb = value === '-inf' || value === 'inf' ? -96 : Number(value);
      const energy = Math.pow(10, rmsDb / 20);
      samples.push({ time: currentTime, rmsDb, energy });
      currentTime = null;
    }
  }

  return samples;
}

function variance(values: number[]) {
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
}

export function bestWindow(samples: EnergySample[], duration: number) {
  if (samples.length === 0) {
    return { startSec: 0, endSec: Math.min(duration, WINDOW_SEC) };
  }

  const maxStart = Math.max(0, duration - WINDOW_SEC);
  let bestScore = -Infinity;
  let bestStart = 0;

  for (let start = 0; start <= maxStart; start += STEP_SEC) {
    const end = start + WINDOW_SEC;
    const windowSamples = samples.filter((s) => s.time >= start && s.time < end);
    if (windowSamples.length === 0) continue;

    const energies = windowSamples.map((s) => s.energy);
    const mean = energies.reduce((sum, v) => sum + v, 0) / energies.length;
    const varValue = variance(energies);

    const leading = windowSamples[0];
    const trailing = windowSamples[windowSamples.length - 1];
    if (leading.rmsDb < SILENCE_DB || trailing.rmsDb < SILENCE_DB) {
      continue;
    }

    const score = mean - varValue;
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
  }

  return { startSec: bestStart, endSec: Math.min(bestStart + WINDOW_SEC, duration) };
}
