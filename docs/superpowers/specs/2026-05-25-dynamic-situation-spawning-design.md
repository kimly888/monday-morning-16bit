# Dynamic Situation Spawning — Design

**Issue:** [#3 — Spawn situations dynamically over time instead of all-at-once](https://github.com/kimly888/monday-morning-16bit/issues/3)
**Date:** 2026-05-25
**Status:** Approved (autonomous build)

## Problem

Today `startMonday()` flips a single boolean and all 3 situations + ~80 chaos items reveal at once over ~1.5s. After resolving the 3 presets, nothing else happens. The demo plateaus instantly.

We want a lifelike, endless triage shift: situations and their visual debris pop up over time, the player resolves them under pressure, the run ends only when chaos overflows.

## Decisions (locked)

| Axis | Choice | Notes |
|---|---|---|
| Win condition | Endless shift | No "complete" mode; ends only via chaos overflow. |
| Run-end pressure | Chaos overflow **and** per-situation timers | Two failure surfaces. |
| Timer expiry behavior | Situation **stays** nagging, chaos already spiked | Work doesn't politely vanish. |
| Spawn rate | Accelerating: 20s → 6s, half-life 60s | Demo only. Real-service mode (#4) replaces this. |
| Spawn source | Reuse 3 templates with light variations | No new content authored in this PR. |
| Visual chaos coupling | Per-spawn burst, 1:1 with situations | Resolving a situation removes *its* debris only. |
| Queue cap policy | Hard cap (6), skip spawns when full | Both UI and chaos visuals stay bounded. |

## Architecture

Three-role split so issue #4 (real Slack/Gmail) drops in without rewriting the loop:

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Trigger    │───▶│    Source    │───▶│  Scheduler   │
│  (when)      │    │  (what)      │    │ (commits to  │
│              │    │              │    │  state)      │
└──────────────┘    └──────────────┘    └──────────────┘
```

- **Trigger** — emits "spawn now" intent.
  - v1: `acceleratingInterval(t)` — interval starts at 20s, asymptotes to 6s, half-life 60s.
  - Future (#4): event bus driven by real Slack/Gmail webhooks.
- **Source** — produces a fully-formed situation object on demand.
  - v1: `templatePoolSource()` — weighted random over `scenario.situations`, picks a random `variant` for title/why, generates fresh id + timer.
  - Future (#4): translator that maps a real event → situation.
- **Scheduler** — glue. Each tick: expire-pass → spawn-pass (cap check) → push to `state.situations[]` → `addChaosBurst()` → schedule next.

## Data model

### `state.situations[]` shape (mutable)

```js
{
  id: "mailroom-1714612345",     // templateKey + spawn timestamp
  templateKey: "mailroom",
  stationKey: "mailroom",
  title: "Inbox unread: 73",     // from variants
  why: "Manager wants triage.",  // from variants
  actionPlan: { ... },           // copied from template
  spawnedAt: 12.4,               // run-time seconds
  timerMs: 30000,
  expiresAt: 42.4,
  expired: false,
  resolved: false,
  resolvedAt: null,              // set on resolve, used for cleanup GC
  chaosItemIds: ["c-184","c-185","c-186","c-187","c-188"]
}
```

### `state` additions

- `runStartedAt: number` — set in `startMonday()`.
- `nextSpawnAt: number` — absolute clock time of next spawn.
- `runOver: boolean` — replaces `mode === "complete"`.
- `runScore: number` — count of resolved situations.

### `state` removals

- `state.resolved` Set — replaced by per-situation `.resolved` flag.
- `mode === "complete"` branch.

### `public/data/monday.json` template changes

```jsonc
{
  "key": "mailroom",
  "actionPlan": { ... },         // unchanged
  "burstCount": 5,               // chaos items per spawn
  "timerMs": 30000,              // default per-situation deadline
  "variants": [
    { "title": "Inbox unread: 47", "why": "Manager triage." },
    { "title": "Inbox unread: 73", "why": "Backlog growing." },
    { "title": "Slack DMs piling up", "why": "Team waiting." }
  ]
}
```

Existing top-level `title`/`why` fold into the first `variants` entry.

## Game loop integration

`tick()` pipeline grows by one step:

```
updatePressure
→ tickScheduler(dt)        ← NEW
→ damp currentChaos
→ updatePlayer
→ updateChaosObjects
→ updateCelebration
→ updateEnvironment
→ updateStationPrompt
→ updateObjective
→ updateHUD
→ audio.update
→ renderer.render
```

### `tickScheduler(dt)`

1. If `state.runOver` → return early.
2. If `state.currentChaos >= CHAOS_OVERFLOW` → set `state.runOver = true`, show game-over banner, return.
3. **Expire pass:** for each unresolved + unexpired situation with `now >= expiresAt`:
   - `.expired = true`
   - `state.targetChaos += EXPIRY_PENALTY`
   - `pulseChaosItems(situation.chaosItemIds)`
4. **GC pass:** drop resolved situations where `now - resolvedAt > CLEANUP_DELAY_S`.
5. **Spawn pass:**
   - Count `active = situations.filter(s => !s.resolved).length`.
   - If `active >= MAX_ACTIVE` → skip (do NOT update `nextSpawnAt`).
   - If `now < nextSpawnAt` → skip.
   - Else:
     - `s = templatePoolSource()`
     - `s.chaosItemIds = addChaosBurst(s.stationKey, template.burstCount)`
     - `state.situations.push(s)`
     - `state.nextSpawnAt = now + acceleratingInterval(now - state.runStartedAt)`

### `acceleratingInterval(t)`

```js
function acceleratingInterval(t) {
  const { INTERVAL_MIN_S, INTERVAL_MAX_S, INTERVAL_HALFLIFE_S } = TUNABLES;
  return INTERVAL_MIN_S + (INTERVAL_MAX_S - INTERVAL_MIN_S) * Math.exp(-t / INTERVAL_HALFLIFE_S);
}
```

### `resolveSituation(id)` changes (`src/scenario.js`)

- Set `.resolved = true`, `.resolvedAt = now`.
- `state.runScore += 1`.
- `state.targetChaos -= RESOLVE_RELIEF` (floor 0).
- `removeChaosItems(situation.chaosItemIds)` (animates out).
- Do not splice immediately — scheduler GC pass removes after `CLEANUP_DELAY_S`.

### `startMonday()` changes

- `state.runStartedAt = clock()`.
- `state.nextSpawnAt = clock() + INITIAL_DELAY_S`.
- `state.situations = []`, `state.runScore = 0`, `state.runOver = false`.
- Force a single immediate spawn so the player has something to do at t=0.
- Do **not** call `buildChaosObjects()` for initial debris (it now no-ops on chaos items).

## Visual chaos refactor (`src/world.js`)

### Before

```
buildChaosObjects()
  ├─ spawn 47 envelopes at mailroom
  ├─ spawn 12 chat bubbles at calendar
  └─ spawn 18 paper sheets at filing
```

All at scene init. Resolving a situation does station-wide clean.

### After

- `buildChaosObjects()` creates empty group containers per station, registers them on `view.chaosGroups`, exits.
- `addChaosBurst(stationKey, count) → string[]` — spawns `count` items at `stationKey`'s cluster, returns ids.
- `removeChaosItems(ids[])` — animates items out by id.
- `pulseChaosItems(ids[])` — red flash by id (for expiry).
- `view.chaosItems: Map<id, { mesh, stationKey }>` — id → mesh lookup.

### Per-station chaos kinds (`src/config.js`)

```js
export const stationChaosKinds = {
  mailroom:  { kinds: ["envelope", "mail-icon"], yJitter: 0.3 },
  calendar:  { kinds: ["chat-bubble", "calendar-icon"], yJitter: 0.6 },
  filing:    { kinds: ["paper-sheet", "folder-icon"], yJitter: 0.2 }
};
```

## HUD + game-over

### `renderSituations()` (`src/hud.js`)

- Reads `state.situations`, filters `!resolved`, sorts by `expiresAt` asc.
- Each card:
  - title, why, station
  - new `<div class="timer-bar">` width = `(expiresAt - now) / timerMs` × 100%
  - red border + "OVERDUE" badge if `expired`

### New HUD elements (`index.html` + `styles.css`)

- `#runScore` — top-left. "RESOLVED: 7".
- `#gameOverBanner` — re-uses `#winBanner` styles. Hidden by default. Shows on `runOver`: "SHIFT ENDED · Resolved: 7 · Survived: 2:14". Start button text flips to "Restart Shift" → reload.

### Removed

- `#winBanner` complete-mode usage (no win condition).

## Tunables (single source)

```js
// src/scheduler.js
export const TUNABLES = {
  MAX_ACTIVE: 6,
  INITIAL_DELAY_S: 2,
  INTERVAL_MAX_S: 20,
  INTERVAL_MIN_S: 6,
  INTERVAL_HALFLIFE_S: 60,
  EXPIRY_PENALTY: 12,
  RESOLVE_RELIEF: 8,
  CHAOS_OVERFLOW: 100,
  CLEANUP_DELAY_S: 5
};
```

## Manager narration

Existing chaos-threshold copy stays. Add two lines:
- First expiry → "That one's overdue. Catch up."
- Chaos ≥ 80 → "Room's about to break."

## Files touched

| File | Change |
|---|---|
| `src/scheduler.js` | **new** — `tickScheduler`, `acceleratingInterval`, `templatePoolSource`, `TUNABLES`. |
| `src/world.js` | Refactor — `buildChaosObjects` becomes empty containers; add `addChaosBurst`, `removeChaosItems`, `pulseChaosItems`. |
| `src/loop.js` | Add `tickScheduler(dt)` to pipeline; drop `mode === "complete"` branch. |
| `src/scenario.js` | `startMonday` resets new fields + immediate spawn; `resolveSituation` per-id cleanup; `openSituation` reads from `state.situations` instead of template. |
| `src/state.js` | New fields: `runStartedAt`, `nextSpawnAt`, `runOver`, `runScore`; drop `state.resolved` Set. |
| `src/config.js` | Add `stationChaosKinds`. |
| `src/hud.js` | `renderSituations` with timer bars + expiry badge; `renderRunScore`; `renderGameOverBanner`. |
| `public/data/monday.json` | Add `variants[]`, `burstCount`, `timerMs` per situation. |
| `index.html` | Add `#runScore`, `#gameOverBanner`. |
| `src/styles.css` | Style timer bars, OVERDUE badge, score, game-over banner. |

## Non-goals (deferred)

- New situation content beyond the 3 existing templates → issue #2.
- Real Slack/Gmail integration → issue #4. Architecture supports it (swap trigger + source).
- Ambient chaos between situations → out of scope.
- Difficulty leaderboards / persistence → out of scope.

## Acceptance

- `npm run dev`: Start Monday → first situation spawns at t=2s with its debris burst. New situations appear every ~20s initially, faster over time, capped at 6 active.
- Resolving a situation removes *only* its debris, drops chaos.
- Ignoring a situation past its timer: card turns red, "OVERDUE" badge, chaos spikes, debris pulses red, situation stays.
- Chaos hits 100% → "SHIFT ENDED" banner with score. Start button → reload.
- `npm run build && npm run preview`: same behavior, no console errors.
