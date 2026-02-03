import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { OriginConfig } from './types.js';

const ScoringWeightsSchema = z.object({
  views: z.number().min(0),
  recency: z.number().min(0),
  duration: z.number().min(0)
});

const PremiereSchema = z.object({
  projectPath: z.string(),
  sequenceName: z.string(),
  logoIntroSec: z.number().min(0),
  exportPresetPath: z.string(),
  textLayerName: z.string()
});

const S3Schema = z.object({
  bucket: z.string(),
  publicBaseUrl: z.string(),
  prefix: z.string()
});

const ConfigSchema = z.object({
  broadcasterId: z.string().min(1, 'broadcasterId is required'),
  dataDir: z.string(),
  timezone: z.string(),
  clipWindowDays: z.number().min(1),
  durationMinSec: z.number().min(1),
  durationMaxSec: z.number().min(1),
  scoringWeights: ScoringWeightsSchema,
  fallbackScheduleSlots: z.array(z.string()).min(1),
  defaultCTA: z.string().min(1),
  voiceRulesPath: z.string().min(1),
  premiere: PremiereSchema,
  s3: S3Schema,
  blackoutDates: z.array(z.string())
});

export function loadConfig(configPath = 'config/origin.config.json'): OriginConfig {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Config not found at ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, 'utf-8');
  const parsed = JSON.parse(raw);
  const config = ConfigSchema.parse(parsed);
  return config;
}
