import { THREE, view } from "./engine.js";
import { state, refs, scenario } from "./state.js";
import { stations, actionPlans } from "./config.js";
import { randomRange } from "./assets.js";
import { audio } from "./audio.js";
import { renderConnectors, renderSituations, pulseRoom } from "./hud.js";

export function startMonday() {
  if (state.started) {
    return;
  }
  state.started = true;
  state.mode = "chaos";
  state.chaosStartedAt = view.clock.getElapsedTime();
  state.baseChaosTarget = scenario.chaos.chaos;
  state.targetChaos = scenario.chaos.chaos;
  state.noise = 54;
  state.shake = 1.15;
  state.lastConnectorState = "chaos";
  state.copyLockedUntil = state.chaosStartedAt + 4.8;
  refs.winBanner.hidden = true;
  refs.startButtonText.textContent = "Next Situation";
  refs.objectiveTitle.textContent = "Read the Monday burst";
  refs.managerCopy.textContent = scenario.managerNarration.chaos;
  renderConnectors(scenario.chaos.connectors);
  renderSituations();
  pulseRoom();
  audio.start();
  audio.blip("start");
}

export function handleAction() {
  if (refs.managerModal.hidden === false) {
    return;
  }
  if (!state.started) {
    startMonday();
    return;
  }
  const situation = state.nearSituationId ? findSituation(state.nearSituationId) : getNextUnresolvedSituation();
  if (situation) {
    openSituation(situation.id);
  }
}

export function openSituation(id) {
  if (!state.started) {
    return;
  }
  const situation = findSituation(id);
  if (!situation || state.resolved.has(situation.id)) {
    return;
  }
  const plan = actionPlans[situation.id];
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
  if (!state.activeSituationId) {
    return;
  }
  const situation = findSituation(state.activeSituationId);
  const plan = situation ? actionPlans[situation.id] : null;
  if (!situation || !plan) {
    return;
  }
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
  const plan = actionPlans[situation.id];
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
  if (!situation || state.resolved.has(id)) {
    return;
  }
  state.resolved.add(id);
  const now = view.clock.getElapsedTime();
  const station = stations[situation.station];

  view.chaosItems.forEach((item, index) => {
    if (item.station !== situation.station) {
      return;
    }
    item.resolving = true;
    item.resolveAt = now + randomRange(index + 99, 0, 0.38);
    item.resolveStart = item.object.position.clone();
    item.resolveStartRotation = item.object.rotation.clone();
    const clean = item.kind === "door" && item.cleanTarget ? item.cleanTarget : station.cleanTarget;
    item.resolveTarget = new THREE.Vector3(
      clean.x + randomRange(index + 31, -0.28, 0.28),
      clean.y + randomRange(index + 37, -0.12, 0.18),
      clean.z + randomRange(index + 41, -0.22, 0.22)
    );
  });

  audio.blip("resolve");
  closeManagerModal();
  updateConnectorState();
  renderSituations();
  pulseRoom();

  const remaining = scenario.situations.length - state.resolved.size;
  if (remaining === 0) {
    state.mode = "complete";
    state.baseChaosTarget = Math.max(8, scenario.calm.chaos - 8);
    state.targetChaos = state.baseChaosTarget;
    state.noise = 0;
    state.shake = 0.45;
    state.winStartedAt = view.clock.getElapsedTime();
    state.copyLockedUntil = state.winStartedAt + 4.2;
    refs.managerCopy.textContent = scenario.managerNarration.complete;
    refs.objectiveTitle.textContent = "Office calm";
    refs.startButtonText.textContent = "Replay Monday";
    refs.winBanner.hidden = false;
    window.setTimeout(() => {
      refs.winBanner.hidden = true;
    }, 3600);
    audio.blip("win");
  } else {
    state.mode = "recovery";
    state.baseChaosTarget = Math.max(18, scenario.chaos.chaos - state.resolved.size * 27);
    state.targetChaos = state.baseChaosTarget;
    state.noise = Math.max(0, state.noise - 18);
    state.shake = Math.min(1, state.shake + 0.28);
    state.copyLockedUntil = view.clock.getElapsedTime() + 2.6;
    refs.managerCopy.textContent = `${remaining} situation${remaining === 1 ? "" : "s"} left. The office is getting breathable.`;
    refs.startButtonText.textContent = "Next Situation";
  }
}

export function updateConnectorState() {
  const counts = { ...scenario.chaos.connectors };
  if (state.resolved.has("client-reply")) {
    counts.email = 14;
    counts.messages = 5;
  }
  if (state.resolved.has("calendar-collision")) {
    counts.calendar = 5;
    counts.tasks = Math.min(counts.tasks, 12);
  }
  if (state.resolved.has("project-update")) {
    counts.docs = 4;
    counts.tasks = 8;
  }
  if (state.resolved.size === scenario.situations.length) {
    renderConnectors(scenario.calm.connectors);
    return;
  }
  renderConnectors(counts);
}

export function findSituation(id) {
  return scenario.situations.find((situation) => situation.id === id);
}

export function getNextUnresolvedSituation() {
  return scenario.situations.find((situation) => !state.resolved.has(situation.id));
}

export function getUnresolvedByStation(station) {
  return scenario.situations.find((situation) => situation.station === station && !state.resolved.has(situation.id));
}
