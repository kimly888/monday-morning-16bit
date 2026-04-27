# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This project has **no build step, no test suite, and no linter**. It is a static page served directly to the browser.

```bash
npm run dev      # python3 -m http.server 5173 — open http://localhost:5173
npm run serve    # alias for dev
```

There is no `npm install` to run — `package.json` declares no dependencies. Three.js is vendored at `vendor/three.module.js` (~1.2 MB) so the demo runs offline during a presentation.

## Architecture

This is a hackathon demo ("Monday Morning 16-bit") — a browser-playable Three.js scene that visualizes a noisy "digital workload" as a chaotic 16-bit office. The player walks to three stations (mailroom, calendar wall, filing cabinet), presses **E** to resolve a situation, and watches the room calm down.

Everything ships as three files plus data:

- `index.html` — declares every HUD element by ID. `src/main.js` reaches into the DOM via the `refs` object at the top of the file; if you add a HUD element, register it there.
- `src/main.js` — single 1569-line ES module containing **all** game logic: scene setup, mesh construction, input handling, game loop, HUD rendering, scenario state machine, and an inline WebAudio synth (`audio` object at the bottom). It uses **top-level await** to load Three.js and the scenario JSON before initializing, so module-level ordering matters.
- `src/styles.css` — pixel-art HUD styling, scanline overlay, mobile pad layout.
- `data/monday.json` — scenario content (chaos/calm metrics, manager narration, the three situations). Loaded via `fetch("./data/monday.json")` from the page root.

### Three.js loading

`main.js` does `await import("../vendor/three.module.js")` (path is relative to `src/main.js`, not to the page). If you move `main.js` or the vendor file, update `THREE_URL` accordingly. There is **no CDN fallback** — the vendor copy is the only source.

### Scenario data has a duplicate fallback

`data/monday.json` is mirrored by an inline `fallbackScenario` constant in `main.js` (used when the fetch fails, e.g. opening `index.html` directly via `file://`). When you change one, change the other or the two will drift.

### Adding or modifying a situation

A situation is wired in **four** places — missing one will break interaction silently:

1. `data/monday.json` `situations[]` and the matching `fallbackScenario` in `main.js`.
2. The `stations` map in `main.js` — the situation's `station` field must match a key here (`mailroom`, `calendar`, `filing`). Each station owns a world-space position and a "clean target" that decoration migrates to on resolve.
3. The `actionPlans` map in `main.js` — keyed by situation `id`, defines the multi-step modal flow (objective, cue copy, button label, steps).
4. `buildChaosObjects()` / `addChaosItem()` in `main.js` — visual debris associated with that station that animates out on resolve.

### Game-loop shape

`tick()` (around line 333) is the per-frame entry point. It runs in a fixed pipeline:

```
updatePressure → damp currentChaos → updatePlayer → updateChaosObjects
→ updateCelebration → updateEnvironment → updateStationPrompt
→ updateObjective → updateHUD → audio.update → renderer.render
```

Mutable game state lives on the single `state` object (~line 111). Smooth transitions use `THREE.MathUtils.damp` against `target*` fields rather than tweens.

### Mode state machine

`state.mode` advances `calm → chaos → complete`:

- **calm**: scene loaded, "Start Monday" not yet pressed. `state.started = false`.
- **chaos**: `startMonday()` flips `state.started`, raises `targetChaos`, spawns chaos visuals, the three situations become resolvable.
- **complete**: all three `state.resolved` entries set; win banner shown. The Start button becomes a reload trigger.

### Input

Keyboard (WASD / arrows / E / Escape) and on-screen `[data-pad]` buttons both feed the same `state.input` / `state.touch` sets, which `updatePlayer` reads. The action button (`E` or pad action) calls `handleAction()` which only fires when the player is within range of an unresolved station marker (tracked via `state.nearSituationId`).
