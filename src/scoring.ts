import type { ClipRecord, OriginConfig } from './types.js';

export type ScoredClip = ClipRecord & { score: number };

function normalize(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) {
    return values.map(() => 1);
  }
  return values.map((v) => (v - min) / (max - min));
}

export function scoreClips(clips: ClipRecord[], config: OriginConfig, nowIso: string) {
  if (clips.length === 0) {
    return [] as ScoredClip[];
  }

  const viewsLog = clips.map((clip) => Math.log1p(clip.views));
  const viewsNorm = normalize(viewsLog);

  const now = new Date(nowIso).getTime();
  const recencyRaw = clips.map((clip) => {
    const created = new Date(clip.createdAt).getTime();
    const ageMs = Math.max(0, now - created);
    const ageDays = ageMs / (1000 * 60 * 60 * 24);
    const score = 1 - ageDays / config.clipWindowDays;
    return Math.max(0, Math.min(1, score));
  });

  const durationScores = clips.map((clip) => {
    const min = config.durationMinSec;
    const max = config.durationMaxSec;
    const target = 15;
    const d = clip.duration;
    if (d < min || d > max) {
      return 0;
    }
    if (d === target) {
      return 1;
    }
    if (d < target) {
      return (d - min) / (target - min);
    }
    return (max - d) / (max - target);
  });

  const weights = config.scoringWeights;
  return clips.map((clip, idx) => {
    const score =
      weights.views * viewsNorm[idx] +
      weights.recency * recencyRaw[idx] +
      weights.duration * durationScores[idx];
    return { ...clip, score };
  });
}
