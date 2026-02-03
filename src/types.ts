export type ScoringWeights = {
  views: number;
  recency: number;
  duration: number;
};

export type PremiereConfig = {
  projectPath: string;
  sequenceName: string;
  logoIntroSec: number;
  exportPresetPath: string;
  textLayerName: string;
};

export type S3Config = {
  bucket: string;
  publicBaseUrl: string;
  prefix: string;
};

export type OriginConfig = {
  broadcasterId: string;
  dataDir: string;
  timezone: string;
  clipWindowDays: number;
  durationMinSec: number;
  durationMaxSec: number;
  scoringWeights: ScoringWeights;
  fallbackScheduleSlots: string[];
  defaultCTA: string;
  voiceRulesPath: string;
  premiere: PremiereConfig;
  s3: S3Config;
  blackoutDates: string[];
};

export type ClipRecord = {
  clipId: string;
  createdAt: string;
  views: number;
  duration: number;
  title: string;
  thumbnailUrl: string;
  localPath: string;
  checksum: string;
};

export type SelectedClip = ClipRecord & {
  score: number;
  rank: number;
};

export type EdlWindow = {
  clipId: string;
  startSec: number;
  endSec: number;
  analysisVersion: string;
};

export type CopyRecord = {
  clipId: string;
  platformCaption: string;
  ctaLine: string;
};

export type RenderRecord = {
  clipId: string;
  exportPath: string;
  exportedAt: string;
};

export type ScheduleRecord = {
  clipId: string;
  scheduledTime: string;
  igMediaId: string;
  status: string;
};

export type Manifest = {
  runId: string;
  startedAt: string;
  endedAt?: string;
  monthTarget: string;
  configSnapshot: OriginConfig;
  ingested: ClipRecord[];
  selected: SelectedClip[];
  edl: EdlWindow[];
  copy: CopyRecord[];
  renders: RenderRecord[];
  schedules: ScheduleRecord[];
  warnings: string[];
  errors: string[];
};
