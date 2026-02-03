# ORIGIN Clip Automation

Automation pipeline for ingesting Twitch clips and producing scheduled Instagram Reels.

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Ensure `ffmpeg` is installed and on your PATH.

3. Copy environment variables:

```bash
cp .env.example .env
```

4. Update `config/origin.config.json` with:
- `broadcasterId`
- Premiere template paths
- S3 bucket and public base URL

## Run

```bash
pnpm run origin:run --month YYYY-MM
```

### Modes

- `--dry-run`
- `--render-only`
- `--schedule-only`

`--dry-run` skips downloads, renders, uploads, and scheduling. It produces a plan-only manifest.

## Premiere Template Requirements

- One master project and one 9:16 sequence.
- ~1s logo intro at the start of the sequence.
- Safe margins enforced in the sequence.
- Optional text layer for burned-in captions (name must match `premiere.textLayerName`).
- AME export preset path configured in `premiere.exportPresetPath`.

## Data Paths

All outputs are stored under `./data` by default:
- `data/clips`
- `data/edl`
- `data/exports`
- `data/manifests`
- `data/db.sqlite`
