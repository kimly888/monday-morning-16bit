# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This project has **no test suite and no linter**. Vite is the dev server (HMR) and bundler.

```bash
npm install      # one-time, installs Vite (the only dep)
npm run dev      # vite dev server on http://localhost:5173 with HMR
npm run build    # vite build → dist/
npm run preview  # serve the built dist/ on :5173
```

Three.js is vendored at `vendor/three.module.js` (~1.2 MB) and imported via `../vendor/three.module.js` from `src/engine.js`.

## Architecture

A browser-playable Three.js scene that visualizes a noisy "digital workload" as a chaotic 16-bit office. The player walks to three stations (mailroom, calendar wall, filing cabinet), presses **E** to resolve a situation, and watches the room calm down.

The codebase is split into ten ES modules under `src/`:

- `main.js` — thin orchestrator: imports + bootstrap (build world, bind input, start loop).
- `engine.js` — top-level `await` for Three.js; owns the shared `view` singleton (scene, renderer, cameras, world group, materials, icon textures, mutable refs to player + lights).
- `state.js` — `refs` (DOM lookups), runtime `state` object, top-level `await loadScenario()` exporting the scenario.
- `config.js` — `connectorRows` and a derived `stations` map built from `scenario.stations` (converts position arrays to `THREE.Vector3`).
- `assets.js` — material/texture/sprite/cube factories + `smoothstep`/`randomRange` helpers.
- `world.js` — geometry builders (`buildOffice`, `buildCalendarWall`, `buildChaosObjects`, etc.) plus obstacle registration.
- `scenario.js` — game state machine: `startMonday`, `openSituation`, `advanceSituationAction`, `resolveSituation`, etc.
- `loop.js` — `tick()` + every per-frame `update*` plus `setCameraMode`.
- `hud.js` — `bindEvents`, `resize`, `updateHUD`, `renderConnectors`, `renderSituations`, `pulseRoom`.
- `audio.js` — WebAudio synth.
- `index.html` — declares every HUD element by ID. `state.js` reaches into the DOM via the `refs` object; if you add a HUD element, register it there.
- `src/styles.css` — pixel-art HUD styling, scanline overlay, mobile pad layout.
- `public/data/monday.json` — scenario content (chaos/calm metrics, manager narration, the three situations). Fetched at startup from `./data/monday.json`; required (no fallback). Lives under `public/` so Vite copies it into `dist/` for the built artifact.

### Module dependency notes

`engine.js` does the top-level `await import("../vendor/three.module.js")` and exports a shared mutable `view` object. Other modules read `view.scene`, `view.materials`, `view.player`, etc. There are intentional cyclic imports between `engine ↔ assets`, `scenario ↔ hud`, and `loop ↔ hud` — all safe because nothing reads cross-module bindings at top level (only inside function bodies).

### Adding or modifying a situation

A situation is wired in **two** places:

1. `public/data/monday.json` — append to `situations[]` (with the multi-step modal flow inline as `actionPlan`). If the situation lives at a new station, also add an entry to the top-level `stations[]` array (key, label, position, cleanTarget, color).
2. `buildChaosObjects()` / `addChaosItem()` in `src/world.js` — visual debris associated with that station that animates out on resolve. This stays imperative because the per-station counts and spatial layout are tightly coupled to the scene geometry.

### Game-loop shape

`tick()` in `src/loop.js` is the per-frame entry point. It runs in a fixed pipeline:

```
updatePressure → damp currentChaos → updatePlayer → updateChaosObjects
→ updateCelebration → updateEnvironment → updateStationPrompt
→ updateObjective → updateHUD → audio.update → renderer.render
```

Mutable game state lives on the single `state` object in `src/state.js`. Smooth transitions use `THREE.MathUtils.damp` against `target*` fields rather than tweens.

### Mode state machine

`state.mode` advances `calm → chaos → complete`:

- **calm**: scene loaded, "Start Monday" not yet pressed. `state.started = false`.
- **chaos**: `startMonday()` flips `state.started`, raises `targetChaos`, spawns chaos visuals, the three situations become resolvable.
- **complete**: all three `state.resolved` entries set; win banner shown. The Start button becomes a reload trigger.

### Input

Keyboard (WASD / arrows / E / Escape) and on-screen `[data-pad]` buttons both feed the same `state.input` / `state.touch` sets, which `updatePlayer` reads. The action button (`E` or pad action) calls `handleAction()` which only fires when the player is within range of an unresolved station marker (tracked via `state.nearSituationId`).
