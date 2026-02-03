Below is a **clean new phase plan** (Phase 0 -> Phase 3) followed by a **single Codex prompt** that reflects the decisions you just locked in.

This is written to be executable, not aspirational.

---

# ORIGIN CLIP AUTOMATION - PHASE PLAN (LOCKED)

## Phase 0 - Locked Prerequisites (decided)

* **Platform:** Instagram only
* **Posting cadence:** 2 posts per week
* **Source:** Twitch Clips only
* **Format:** 9:16
* **Brand voice:** existing canon-aligned rules (no hype, minimal, craft-forward)
* **Premiere template:**

  * One master project
  * One 9:16 master sequence
  * ~1s logo intro (stamp, not title card)
  * Safe margins enforced
  * Burned-in captions **OFF by default**, but supported via feature flag

Phase 0 is **closed** once the template exists and renders manually once.

---

## Phase 1 - Ingest & Selection (automation-first)

**Goal:** reliably produce a weekly pool of good candidates.

* Fetch Twitch Clips via API
* Download and dedupe clips locally
* Rank clips using simple, reliable signals:

  * views
  * recency
  * duration suitability
* Select enough clips to cover:

  * 2/week through end of month
  * or "from now -> end of month" if mid-cycle

**Done when**

* A manifest lists candidate clips with scores and file paths
* No editing or scheduling yet

---

## Phase 2 - Trim, Copy, Render

**Goal:** turn candidates into ready-to-post videos.

* Determine best 15s window per clip

  * use audio-energy stability
  * avoid silence / dead air
* Generate:

  * platform caption
  * CTA (origin-focused)
* Open Premiere Pro
* Use the master template to:

  * insert logo intro
  * insert clip at trimmed in/out
  * optionally render burned-in text (flagged OFF)
* Export Reels-ready MP4s with consistent naming

**Done when**

* All exports exist
* Each export has caption + CTA
* Everything is recorded in a manifest

---

## Phase 3 - Schedule & Calendar Population

**Goal:** hands-off monthly scheduling.

* Implement **best-time logic**:

  * Prefer insights if available
  * Otherwise heuristic-based time selection
* Schedule 2 posts/week until:

  * end of month, or
  * "now + remaining weeks"
* Avoid:

  * same-day collisions
  * event blackout windows
* Upload + schedule via Meta APIs

  * UI automation only if API fails

**Done when**

* Instagram calendar is populated
* Post IDs + timestamps are logged
* No manual posting required

---

## Definition of "System Done"

The system is done when a single command:

* downloads clips
* selects + trims them
* renders exports
* schedules posts
* outputs a full audit manifest

No manual editing.
No manual scheduling.
Human review is optional, not required.

---

# CODEX PROMPT (FINAL, COPY/PASTE)

```
Project classification: agent automation pipeline (content ops).

Objective:
Build an automated system that turns Twitch Clips from ORIGIN streams into scheduled Instagram Reels, end-to-end, with minimal human involvement.

Locked Decisions:
- Platform: Instagram only
- Source: Twitch Clips only
- Format: 9:16
- Cadence: 2 posts per week
- Brand voice: minimal, no hype, craft-forward (existing rules)
- Burned-in captions: OFF by default (feature-flagged)
- Scheduling: best-time logic (not fixed days)

------------------------
PIPELINE STAGES
------------------------

STAGE 1 - INGEST
- Fetch Twitch Clips via Twitch API for the ORIGIN channel.
- Download clips locally.
- Dedupe using clip_id + checksum.
- Persist metadata in a local DB (SQLite acceptable).

Metadata must include:
- clip_id
- created_at
- views
- duration
- local_path

STAGE 2 - SCORE & SELECT
- Rank clips using:
  - views
  - recency
  - duration suitability
- Select enough clips to fill:
  - 2/week through end of target month
  - or from "now" through end of month if mid-cycle

STAGE 3 - BEST 15 SECONDS
- For clips longer than 15s:
  - compute best 15s window using audio-energy stability
- Reject clips shorter than configurable minimum (default 12s).
- Output an EDL:
  - start_sec
  - end_sec

STAGE 4 - CAPTION + CTA
- Generate:
  - platformCaption
  - ctaLine
- Keep copy short, factual, non-hype.
- Align to ORIGIN and underground house language.
- Do not invent tone.

STAGE 5 - RENDER (PREMIERE)
- Use a single Premiere Pro template project:
  - 9:16 master sequence
  - ~1s logo intro animation
  - safe margins enforced
  - optional burned-in text layer
- Automate Premiere to:
  - import clip
  - apply EDL trim
  - insert clip after logo intro
  - populate text only if burnedInCaptions=true
  - export via Media Encoder preset

Export naming:
YYYY-MM-DD_origin_clip_<clipId>.mp4

STAGE 6 - SCHEDULE (META)
- Implement best-time scheduling:
  - Prefer insights-based times if accessible
  - Else use heuristic distribution across the week
- Schedule exactly 2 posts/week.
- Avoid collisions and blackout windows.
- Upload and schedule via Meta APIs.
- Fall back to Playwright UI automation only if APIs are unavailable.

------------------------
MANIFEST & CONTROL
------------------------

- Write a manifest JSON per run including:
  - clips ingested
  - clips selected
  - trim windows
  - captions + CTAs
  - export file paths
  - scheduled post IDs and timestamps

- Provide CLI entrypoint:
  pnpm run origin:run --month YYYY-MM

- Support modes:
  --dry-run
  --render-only
  --schedule-only

- On failure:
  - stop safely
  - preserve state
  - do not partially schedule content

------------------------
CONSTRAINTS
------------------------
- Reuse existing modules when available.
- If reusing a module from another context, rename it to a generic name and update all usages.
- Do not create duplicate logic for scoring, trimming, or scheduling.
- System must be deterministic and auditable.

Outcome:
A repeatable automation system that reliably produces and schedules ORIGIN promo clips without manual editing or calendar work.
```

---
