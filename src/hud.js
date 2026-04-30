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
    if (state.mode === "complete") {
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

export function renderSituations() {
  refs.situationCards.innerHTML = "";
  const unresolved = scenario.situations.filter((situation) => !state.resolved.has(situation.id)).length;
  refs.dockCount.textContent = String(unresolved);
  refs.dockLabel.textContent = unresolved === 1 ? "situation" : "situations";

  scenario.situations.forEach((situation) => {
    const resolved = state.resolved.has(situation.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `situation-card ${resolved ? "resolved" : ""}`;
    button.dataset.icon = situation.icon;
    button.setAttribute("aria-label", `${situation.title}: ${situation.metric}`);
    button.disabled = resolved || !state.started;

    const icon = document.createElement("span");
    icon.className = "card-icon";
    icon.textContent = getIconGlyph(situation.icon);

    const title = document.createElement("h3");
    title.textContent = resolved ? "Resolved" : situation.title;

    const metric = document.createElement("p");
    metric.textContent = resolved ? "Office object settled." : situation.metric;

    const severity = document.createElement("span");
    severity.className = `severity ${situation.severity.toLowerCase()}`;
    severity.textContent = resolved ? "Clear" : situation.severity;

    button.append(icon, title, metric, severity);
    button.addEventListener("click", () => openSituation(situation.id));
    refs.situationCards.append(button);
  });
}

function getIconGlyph(icon) {
  if (icon === "calendar") return "C";
  if (icon === "doc") return "D";
  return "E";
}
