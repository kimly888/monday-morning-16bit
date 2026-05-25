import { view } from "./engine.js";
import { state, refs, scenario } from "./state.js";
import { stations } from "./config.js";
import { audio } from "./audio.js";
import { renderConnectors, renderSituations, pulseRoom, renderRunScore } from "./hud.js";
import { removeChaosItems } from "./world.js";
import { spawnSituation, TUNABLES, acceleratingInterval } from "./scheduler.js";

export function startMonday() {
  if (state.started && !state.runOver) return;
  if (state.runOver) {
    window.location.reload();
    return;
  }

  const now = view.clock.getElapsedTime();
  state.started = true;
  state.mode = "chaos";
  state.runStartedAt = now;
  state.chaosStartedAt = now;
  state.nextSpawnAt = now + TUNABLES.INITIAL_DELAY_S;
  state.runOver = false;
  state.runScore = 0;
  state.expiryNarrationFired = false;
  state.criticalNarrationFired = false;
  state.situations = [];
  state.baseChaosTarget = scenario.chaos.chaos;
  state.targetChaos = scenario.chaos.chaos;
  state.noise = 54;
  state.shake = 1.15;
  state.lastConnectorState = "chaos";
  state.copyLockedUntil = now + 4.8;
  if (refs.winBanner) refs.winBanner.hidden = true;
  if (refs.gameOverBanner) refs.gameOverBanner.hidden = true;
  refs.startButtonText.textContent = "Resolve Next";
  refs.objectiveTitle.textContent = "Read the Monday burst";
  refs.managerCopy.textContent = scenario.managerNarration.chaos;

  spawnSituation(now);
  updateConnectorState();
  renderSituations();
  renderRunScore();
  pulseRoom();
  audio.start();
  audio.blip("start");
}

export function handleAction() {
  if (refs.managerModal.hidden === false) return;
  if (!state.started || state.runOver) {
    startMonday();
    return;
  }
  const situation = state.nearSituationId ? findSituation(state.nearSituationId) : getNextUnresolvedSituation();
  if (situation) {
    openSituation(situation.id);
  }
}

export function openSituation(id) {
  if (!state.started || state.runOver) return;
  const situation = findSituation(id);
  if (!situation || situation.resolved) return;
  const plan = situation.actionPlan;
  state.activeSituationId = id;
  state.miniStep = 0;
  state.copyLockedUntil = view.clock.getElapsedTime() + 2.4;
  refs.objectiveTitle.textContent = plan?.objective ?? situation.title;
  refs.managerCopy.textContent = plan?.cue ?? situation.action;
  refs.modalTitle.textContent = situation.title;
  refs.modalWhy.textContent = situation.why;
  renderMiniActions(situation);
  refs.managerModal.hidden = false;
  if (document.pointerLockElement === refs.canvas) {
    document.exitPointerLock();
  }
  refs.approveButton.focus();
}

export function closeManagerModal() {
  refs.managerModal.hidden = true;
  state.activeSituationId = null;
  state.miniStep = 0;
}

export function advanceSituationAction() {
  if (!state.activeSituationId) return;
  const situation = findSituation(state.activeSituationId);
  const plan = situation?.actionPlan;
  if (!situation || !plan) return;
  if (state.miniStep < plan.steps.length - 1) {
    state.miniStep += 1;
    state.noise = Math.max(0, state.noise - 12);
    state.shake = Math.min(1.1, state.shake + 0.24);
    state.copyLockedUntil = view.clock.getElapsedTime() + 1.7;
    refs.managerCopy.textContent = plan.steps[state.miniStep].detail;
    renderMiniActions(situation);
    pulseRoom();
    audio.blip("step");
    return;
  }
  resolveSituation(situation.id);
}

export function renderMiniActions(situation) {
  const plan = situation.actionPlan;
  refs.miniActions.innerHTML = "";
  if (!plan) {
    refs.modalAction.textContent = situation.action;
    refs.modalDraft.textContent = situation.draft;
    refs.approveButton.textContent = "Approve Resolution";
    return;
  }

  plan.steps.forEach((step, index) => {
    const item = document.createElement("span");
    item.className = `mini-step ${index < state.miniStep ? "done" : ""} ${index === state.miniStep ? "active" : ""}`;
    item.textContent = `${index + 1}. ${step.label}`;
    refs.miniActions.append(item);
  });

  refs.modalAction.textContent = plan.steps[state.miniStep]?.detail ?? situation.action;
  refs.modalDraft.textContent =
    state.miniStep >= plan.steps.length - 1 ? situation.draft : "Complete the action chain to unlock the GPT-5.5 draft.";
  refs.approveButton.textContent = state.miniStep >= plan.steps.length - 1 ? "Approve Resolution" : plan.button;
}

export function resolveSituation(id) {
  const situation = findSituation(id);
  if (!situation || situation.resolved) return;

  const now = view.clock.getElapsedTime();
  situation.resolved = true;
  situation.resolvedAt = now;
  state.runScore += 1;
  state.targetChaos = Math.max(scenario.calm.chaos, state.targetChaos - TUNABLES.RESOLVE_RELIEF);
  state.noise = Math.max(0, state.noise - 18);
  state.shake = Math.min(1, state.shake + 0.28);
  state.copyLockedUntil = now + 2.0;

  removeChaosItems(situation.chaosItemIds);

  audio.blip("resolve");
  closeManagerModal();
  updateConnectorState();
  renderSituations();
  renderRunScore();
  pulseRoom();
  refs.managerCopy.textContent = `Resolved ${state.runScore}. Watch the next one.`;
}

export function updateConnectorState() {
  const calm = scenario.calm.connectors;
  const tally = { mailroom: 0, calendar: 0, filing: 0 };
  state.situations.forEach((s) => {
    if (!s.resolved) tally[s.stationKey] = (tally[s.stationKey] ?? 0) + 1;
  });

  const counts = {
    email: calm.email + tally.mailroom * 12,
    messages: calm.messages + tally.mailroom * 3,
    calendar: calm.calendar + tally.calendar * 3,
    tasks: calm.tasks + tally.calendar * 2 + tally.filing * 3,
    docs: calm.docs + tally.filing * 2
  };
  renderConnectors(counts);
}

export function findSituation(id) {
  return state.situations.find((s) => s.id === id);
}

export function getNextUnresolvedSituation() {
  return state.situations.find((s) => !s.resolved);
}

export function getUnresolvedByStation(station) {
  return state.situations.find((s) => s.stationKey === station && !s.resolved);
}
