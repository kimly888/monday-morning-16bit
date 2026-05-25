import { view } from "./engine.js";
import { state, scenario, refs } from "./state.js";
import { addChaosBurst, pulseChaosItems, gcChaosItems } from "./world.js";
import { audio } from "./audio.js";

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

export function acceleratingInterval(t) {
  const { INTERVAL_MIN_S, INTERVAL_MAX_S, INTERVAL_HALFLIFE_S } = TUNABLES;
  return INTERVAL_MIN_S + (INTERVAL_MAX_S - INTERVAL_MIN_S) * Math.exp(-t / INTERVAL_HALFLIFE_S);
}

export function tickScheduler() {
  if (!state.started || state.runOver) {
    gcChaosItems();
    return;
  }

  const now = view.clock.getElapsedTime();

  if (state.currentChaos >= TUNABLES.CHAOS_OVERFLOW - 0.5) {
    endRun();
    return;
  }

  let firedExpiry = false;
  state.situations.forEach((s) => {
    if (s.resolved || s.expired) return;
    if (now >= s.expiresAt) {
      s.expired = true;
      state.targetChaos = Math.min(99, state.targetChaos + TUNABLES.EXPIRY_PENALTY);
      pulseChaosItems(s.chaosItemIds);
      firedExpiry = true;
    }
  });
  if (firedExpiry && !state.expiryNarrationFired) {
    state.expiryNarrationFired = true;
    refs.managerCopy.textContent = scenario.managerNarration.overdue ?? "An expired situation is hitting the room.";
    state.copyLockedUntil = now + 3.2;
    audio.blip("step");
  }

  if (!state.criticalNarrationFired && state.currentChaos >= 80) {
    state.criticalNarrationFired = true;
    refs.managerCopy.textContent = scenario.managerNarration.critical ?? "The room is about to break.";
    state.copyLockedUntil = now + 3.2;
  }

  for (let i = state.situations.length - 1; i >= 0; i -= 1) {
    const s = state.situations[i];
    if (s.resolved && now - s.resolvedAt > TUNABLES.CLEANUP_DELAY_S) {
      state.situations.splice(i, 1);
    }
  }

  const activeCount = state.situations.filter((s) => !s.resolved).length;
  if (activeCount >= TUNABLES.MAX_ACTIVE) {
    gcChaosItems();
    return;
  }
  if (now < state.nextSpawnAt) {
    gcChaosItems();
    return;
  }

  spawnSituation(now);
  state.nextSpawnAt = now + acceleratingInterval(now - state.runStartedAt);
  gcChaosItems();
}

export function spawnSituation(now) {
  const template = pickTemplate();
  if (!template) return null;
  const variant = pickVariant(template);
  state.spawnCounter += 1;
  const id = `${template.key}-${state.spawnCounter}-${Math.floor(now * 1000)}`;
  const timerMs = template.timerMs ?? 30000;
  const chaosItemIds = addChaosBurst(template.station, template.burstCount ?? 5);

  const situation = {
    id,
    templateKey: template.key,
    stationKey: template.station,
    station: template.station,
    icon: template.icon,
    severity: template.severity,
    title: variant.title,
    metric: variant.metric,
    why: variant.why,
    action: variant.action,
    draft: variant.draft,
    actionPlan: template.actionPlan,
    spawnedAt: now,
    timerMs,
    expiresAt: now + timerMs / 1000,
    expired: false,
    resolved: false,
    resolvedAt: null,
    chaosItemIds
  };
  state.situations.push(situation);
  audio.blip("step");
  return situation;
}

function pickTemplate() {
  const templates = scenario.situations;
  if (!templates.length) return null;
  const totalWeight = templates.reduce((sum, t) => sum + (t.weight ?? 1), 0);
  let roll = pseudoRandom(state.spawnCounter * 31 + 7) * totalWeight;
  for (const t of templates) {
    roll -= t.weight ?? 1;
    if (roll <= 0) return t;
  }
  return templates[templates.length - 1];
}

function pickVariant(template) {
  const variants = template.variants?.length ? template.variants : [template];
  state.variantCounter += 1;
  const index = state.variantCounter % variants.length;
  return variants[index];
}

function pseudoRandom(seed) {
  const x = Math.sin(seed * 999.91) * 43758.5453;
  return x - Math.floor(x);
}

function endRun() {
  state.runOver = true;
  state.mode = "gameover";
  state.targetChaos = TUNABLES.CHAOS_OVERFLOW;
  state.copyLockedUntil = view.clock.getElapsedTime() + 6;
  refs.objectiveTitle.textContent = "Shift Ended";
  refs.managerCopy.textContent = scenario.managerNarration.gameover ?? "The day got away from us.";
  refs.startButtonText.textContent = "Restart Shift";

  const elapsed = view.clock.getElapsedTime() - state.runStartedAt;
  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60).toString().padStart(2, "0");
  if (refs.gameOverStats) {
    refs.gameOverStats.textContent = `Resolved: ${state.runScore} · Survived: ${mins}:${secs}`;
  }
  if (refs.gameOverBanner) {
    refs.gameOverBanner.hidden = false;
  }
  audio.blip("win");
}
