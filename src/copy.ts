import fs from 'node:fs';
import type { ClipRecord, CopyRecord, OriginConfig } from './types.js';

export type VoiceRules = {
  approvedPhrases: string[];
  standardCtas: string[];
};

export function loadVoiceRules(filePath: string): VoiceRules {
  const approvedPhrases: string[] = [];
  const standardCtas: string[] = [];

  if (!fs.existsSync(filePath)) {
    return { approvedPhrases, standardCtas };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/);

  let mode: 'approved' | 'cta' | null = null;
  for (const line of lines) {
    if (line.trim().startsWith('### Approved Phrasing')) {
      mode = 'approved';
      continue;
    }
    if (line.trim().startsWith('## 7. Standard CTAs')) {
      mode = 'cta';
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('### ') || line.startsWith('# ')) {
      mode = null;
    }

    if (mode === 'approved' || mode === 'cta') {
      const match = line.match(/^\s*-\s+"?(.+?)"?\s*$/);
      if (match) {
        const value = match[1].trim();
        if (value) {
          if (mode === 'approved') {
            approvedPhrases.push(value);
          } else {
            standardCtas.push(value);
          }
        }
      }
    }
  }

  return { approvedPhrases, standardCtas };
}

function cleanTitle(title: string) {
  return title.replace(/\s+/g, ' ').replace(/\s*\|\s*/g, ' ').trim();
}

export function generateCopy(clip: ClipRecord, config: OriginConfig, rules: VoiceRules): CopyRecord {
  const title = cleanTitle(clip.title);
  const approved = rules.approvedPhrases.find((p) => p.toLowerCase().includes('underground house'));
  const base = approved ?? 'Underground house only.';
  const caption = title ? `${title}. ${base}` : base;
  const cta = config.defaultCTA;

  return {
    clipId: clip.clipId,
    platformCaption: caption,
    ctaLine: cta
  };
}
