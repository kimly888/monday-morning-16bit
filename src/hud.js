import { THREE, view } from "./engine.js";
import { state, refs, scenario } from "./state.js";
import { connectorRows } from "./config.js";
import {
  startMonday,
  handleAction,
  openSituation,
  closeManagerModal,
  advanceSituationAction,
  getNextUnresolvedSituation
} from "./scenario.js";
import { setCameraMode } from "./loop.js";

export function bindEvents() {
  window.addEventListener("resize", resize);

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      event.preventDefault();
      state.input.add(code);
    }
    if (code === "KeyE" && !event.repeat) {
      event.preventDefault();
      handleAction();
    }
    if (code === "KeyV" && !event.repeat) {
      event.preventDefault();
      setCameraMode(state.cameraMode === "fps" ? "iso" : "fps");
    }
    if (code === "Escape") {
      closeManagerModal();
    }
  });

  window.addEventListener("keyup", (event) => {
    state.input.delete(event.code);
  });

  refs.startButton.addEventListener("click", () => {
    if (state.runOver) {
      window.location.reload();
      return;
    }
    if (!state.started) {
      startMonday();
      return;
    }
    const next = getNextUnresolvedSituation();
    if (next) {
      openSituation(next.id);
    }
  });

  refs.closeModal.addEventListener("click", closeManagerModal);
  refs.managerModal.addEventListener("click", (event) => {
    if (event.target === refs.managerModal) {
      closeManagerModal();
    }
  });
  refs.approveButton.addEventListener("click", advanceSituationAction);

  document.querySelectorAll("[data-pad]").forEach((button) => {
    const key = button.dataset.pad;
    const add = (event) => {
      event.preventDefault();
      if (key === "action") {
        handleAction();
      } else {
        state.touch.add(key);
      }
    };
    const remove = () => state.touch.delete(key);
    button.addEventListener("pointerdown", add);
    button.addEventListener("pointerup", remove);
    button.addEventListener("pointercancel", remove);
    button.addEventListener("pointerleave", remove);
  });

  refs.canvas.addEventListener("click", () => {
    if (state.cameraMode === "fps" && document.pointerLockElement !== refs.canvas) {
      refs.canvas.requestPointerLock?.();
    }
  });

  document.addEventListener("pointerlockchange", () => {
    state.pointerLocked = document.pointerLockElement === refs.canvas;
  });

  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement !== refs.canvas) return;
    const sensitivity = 0.0025;
    state.yaw -= event.movementX * sensitivity;
    state.pitch = THREE.MathUtils.clamp(state.pitch - event.movementY * sensitivity, -1.2, 1.2);
  });
}

export function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const renderScale = width < 720 ? 0.64 : 0.52;
  view.renderer.setSize(Math.max(320, Math.floor(width * renderScale)), Math.max(220, Math.floor(height * renderScale)), false);
  refs.canvas.style.width = `${width}px`;
  refs.canvas.style.height = `${height}px`;

  const aspect = width / height;
  const frustum = width < 720 ? 10.4 : 12.1;
  view.camera.left = (-frustum * aspect) / 2;
  view.camera.right = (frustum * aspect) / 2;
  view.camera.top = frustum / 2;
  view.camera.bottom = -frustum / 2;
  view.camera.updateProjectionMatrix();

  view.fpsCamera.aspect = aspect;
  view.fpsCamera.updateProjectionMatrix();
}

let lastRenderedSituationKey = "";

export function updateHUD() {
  const value = Math.round(state.currentChaos);
  const noise = Math.round(state.noise);
  document.body.dataset.started = String(state.started);
  document.body.dataset.mode = state.mode;
  refs.chaosValue.textContent = String(value);
  refs.chaosBar.style.width = `${THREE.MathUtils.clamp(value, 0, 100)}%`;
  refs.noiseValue.textContent = String(noise);
  refs.noiseBar.style.width = `${THREE.MathUtils.clamp(noise, 0, 100)}%`;
  const hot = value > 65;
  refs.connectorStatus.innerHTML = `<span class="status-dot"></span><span>${hot ? "systems overloaded" : "systems nominal"}</span>`;

  // Re-render situation cards whenever the active set or expiry state changes.
  const key = state.situations
    .map((s) => `${s.id}:${s.resolved ? "r" : s.expired ? "x" : "a"}`)
    .join("|");
  if (key !== lastRenderedSituationKey) {
    lastRenderedSituationKey = key;
    renderSituations();
  }
  updateTimerBars();
}

export function pulseRoom() {
  refs.roomFlash.classList.remove("show");
  void refs.roomFlash.offsetWidth;
  refs.roomFlash.classList.add("show");
  window.setTimeout(() => {
    refs.roomFlash.classList.remove("show");
  }, 240);
}

export function renderConnectors(counts) {
  refs.connectorList.innerHTML = "";
  connectorRows.forEach((row) => {
    const li = document.createElement("li");
    li.className = `connector-row ${counts[row.key] > scenario.calm.connectors[row.key] + 4 ? "hot" : ""}`;

    const icon = document.createElement("span");
    icon.className = "connector-icon";
    icon.textContent = row.icon;

    const label = document.createElement("span");
    label.textContent = row.label;

    const count = document.createElement("span");
    count.className = "connector-count";
    count.textContent = String(counts[row.key]);

    const pulse = document.createElement("span");
    pulse.className = "connector-pulse";

    li.append(icon, label, count, pulse);
    refs.connectorList.append(li);
  });
}

export function renderRunScore() {
  if (!refs.runScore) return;
  refs.runScore.textContent = String(state.runScore);
}

export function renderSituations() {
  refs.situationCards.innerHTML = "";
  const active = state.situations
    .filter((s) => !s.resolved)
    .sort((a, b) => a.expiresAt - b.expiresAt);
  refs.dockCount.textContent = String(active.length);
  refs.dockLabel.textContent = active.length === 1 ? "situation" : "situations";

  active.forEach((situation) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `situation-card ${situation.expired ? "expired" : ""}`;
    button.dataset.icon = situation.icon;
    button.dataset.situationId = situation.id;
    button.setAttribute("aria-label", `${situation.title}: ${situation.metric ?? ""}`);
    button.disabled = !state.started || state.runOver;

    const icon = document.createElement("span");
    icon.className = "card-icon";
    icon.textContent = getIconGlyph(situation.icon);

    const title = document.createElement("h3");
    title.textContent = situation.title;

    const metric = document.createElement("p");
    metric.textContent = situation.metric ?? "";

    const severity = document.createElement("span");
    severity.className = `severity ${(situation.severity ?? "low").toLowerCase()}`;
    severity.textContent = situation.expired ? "OVERDUE" : situation.severity ?? "Low";

    const timer = document.createElement("span");
    timer.className = "timer-bar";
    timer.dataset.situationId = situation.id;
    const timerFill = document.createElement("span");
    timerFill.className = "timer-fill";
    timer.append(timerFill);

    button.append(icon, title, metric, severity, timer);
    button.addEventListener("click", () => openSituation(situation.id));
    refs.situationCards.append(button);
  });
}

function updateTimerBars() {
  const now = view.clock.getElapsedTime();
  document.querySelectorAll(".situation-card .timer-bar").forEach((bar) => {
    const id = bar.dataset.situationId;
    const s = state.situations.find((x) => x.id === id);
    if (!s) return;
    const remaining = Math.max(0, s.expiresAt - now);
    const ratio = THREE.MathUtils.clamp(remaining / (s.timerMs / 1000), 0, 1);
    const fill = bar.firstElementChild;
    if (fill) fill.style.width = `${ratio * 100}%`;
    bar.dataset.expired = s.expired ? "true" : "false";
  });
}

function getIconGlyph(icon) {
  if (icon === "calendar") return "C";
  if (icon === "doc") return "D";
  return "E";
}
