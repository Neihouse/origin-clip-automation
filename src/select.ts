import type { SelectedClip } from './types.js';
import type { ScoredClip } from './scoring.js';
import type { OriginConfig } from './types.js';

export function selectTopClips(options: {
  scored: ScoredClip[];
  config: OriginConfig;
  targetCount: number;
}) {
  const { scored, config, targetCount } = options;
  const filtered = scored.filter(
    (clip) => clip.duration >= config.durationMinSec && clip.duration <= config.durationMaxSec
  );

  const sorted = [...filtered].sort((a, b) => b.score - a.score);
  const selected: SelectedClip[] = sorted.slice(0, targetCount).map((clip, idx) => ({
    ...clip,
    rank: idx + 1
  }));

  return selected;
}
