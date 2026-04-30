import { THREE, view } from "./engine.js";
import { state, refs, scenario } from "./state.js";
import { stations, actionPlans } from "./config.js";
import { smoothstep, randomRange } from "./assets.js";
import { collidesAt } from "./world.js";
import { findSituation, getNextUnresolvedSituation, getUnresolvedByStation } from "./scenario.js";
import { updateHUD } from "./hud.js";
import { audio } from "./audio.js";

export function setCameraMode(mode) {
  if (state.cameraMode === mode) return;
  state.cameraMode = mode;
  if (mode === "fps") {
    state.yaw = view.player.rotation.y;
    state.pitch = -0.05;
    view.activeCamera = view.fpsCamera;
    view.player.visible = false;
  } else {
    view.activeCamera = view.camera;
    view.player.visible = true;
    if (document.pointerLockElement === refs.canvas) {
      document.exitPointerLock();
    }
  }
  document.body.dataset.view = mode;
  if (refs.viewHintCopy) {
    refs.viewHintCopy.textContent = mode === "fps" ? "Isometric" : "First-person";
  }
}

export function tick() {
  const dt = Math.min(view.clock.getDelta(), 0.05);
  const elapsed = view.clock.getElapsedTime();

  updatePressure(dt, elapsed);
  state.currentChaos = THREE.MathUtils.damp(state.currentChaos, state.targetChaos, 2.2, dt);

  updatePlayer(dt, elapsed);
  updateChaosObjects(elapsed);
  updateCelebration(elapsed);
  updateEnvironment(dt, elapsed);
  updateStationPrompt();
  updateObjective(elapsed);
  updateHUD();
  audio.update(state.currentChaos / 100);

  view.renderer.render(view.scene, view.activeCamera);
  requestAnimationFrame(tick);
}

function updatePressure(dt, elapsed) {
  const modalOpen = refs.managerModal.hidden === false;
  if (!state.started) {
    state.noise = THREE.MathUtils.damp(state.noise, 0, 4, dt);
    state.targetChaos = state.baseChaosTarget;
    return;
  }

  if (state.mode === "complete") {
    state.noise = THREE.MathUtils.damp(state.noise, 0, 5, dt);
    state.targetChaos = state.baseChaosTarget;
    return;
  }

  const remaining = scenario.situations.length - state.resolved.size;
  const sinceStart = Math.max(0, elapsed - state.chaosStartedAt);
  const pressureWave = (Math.sin(elapsed * 1.7) + 1) * 4.5 + (Math.sin(elapsed * 3.4 + 1.2) + 1) * 2.6;
  const sceneHeat = smoothstep(1.8, 8.5, sinceStart) * 20;
  const proximityRelief = state.nearSituationId ? 6 : 0;
  const modalRelief = modalOpen ? 12 : 0;
  const targetNoise = THREE.MathUtils.clamp(
    remaining * 14 + sceneHeat + pressureWave - state.resolved.size * 9 - proximityRelief - modalRelief,
    0,
    100
  );

  state.noise = THREE.MathUtils.damp(state.noise, targetNoise, 2.4, dt);
  state.targetChaos = THREE.MathUtils.clamp(state.baseChaosTarget + state.noise * 0.16, 14, 98);
}

function updatePlayer(dt, elapsed) {
  state.shake = Math.max(0, state.shake - dt * 1.5);

  let inputX = 0;
  let inputZ = 0;
  if (state.input.has("KeyW") || state.input.has("ArrowUp") || state.touch.has("up")) inputZ -= 1;
  if (state.input.has("KeyS") || state.input.has("ArrowDown") || state.touch.has("down")) inputZ += 1;
  if (state.input.has("KeyA") || state.input.has("ArrowLeft") || state.touch.has("left")) inputX -= 1;
  if (state.input.has("KeyD") || state.input.has("ArrowRight") || state.touch.has("right")) inputX += 1;

  const modalOpen = refs.managerModal.hidden === false;
  const moving = !modalOpen && (inputX !== 0 || inputZ !== 0);
  const player = view.player;

  if (moving) {
    let moveX;
    let moveZ;
    if (state.cameraMode === "fps") {
      const fwdX = Math.sin(state.yaw);
      const fwdZ = Math.cos(state.yaw);
      const rightX = -Math.cos(state.yaw);
      const rightZ = Math.sin(state.yaw);
      const dx = -inputZ * fwdX + inputX * rightX;
      const dz = -inputZ * fwdZ + inputX * rightZ;
      const len = Math.hypot(dx, dz) || 1;
      moveX = dx / len;
      moveZ = dz / len;
    } else {
      const len = Math.hypot(inputX, inputZ) || 1;
      moveX = inputX / len;
      moveZ = inputZ / len;
    }

    const speed = state.currentChaos > 70 ? 2.35 : 2.65;
    const radius = 0.3;
    const proposedX = THREE.MathUtils.clamp(player.position.x + moveX * speed * dt, -7.75, 7.65);
    if (!collidesAt(proposedX, player.position.z, radius)) {
      player.position.x = proposedX;
    }
    const proposedZ = THREE.MathUtils.clamp(player.position.z + moveZ * speed * dt, -4.7, 4.75);
    if (!collidesAt(player.position.x, proposedZ, radius)) {
      player.position.z = proposedZ;
    }

    if (state.cameraMode === "fps") {
      player.rotation.y = state.yaw;
    } else {
      player.rotation.y = Math.atan2(moveX, moveZ);
    }
    player.position.y = Math.sin(elapsed * 13) * 0.035;
  } else {
    player.position.y = THREE.MathUtils.damp(player.position.y, 0, 10, dt);
    if (state.cameraMode === "fps") {
      player.rotation.y = state.yaw;
    }
  }

  if (state.cameraMode === "fps") {
    updateFpsCamera();
  } else {
    updateIsoCamera(dt, elapsed);
  }
}

function updateIsoCamera(dt, elapsed) {
  const player = view.player;
  const camera = view.camera;
  const target = new THREE.Vector3(player.position.x * 0.1, 0.85, player.position.z * 0.07);
  const highChaosZoom = THREE.MathUtils.lerp(1.02, 0.92, smoothstep(0.52, 0.94, state.currentChaos / 100));
  const targetZoom = state.mode === "complete" ? 1.08 : highChaosZoom;
  camera.zoom = THREE.MathUtils.damp(camera.zoom, targetZoom, 2.2, dt);
  camera.updateProjectionMatrix();

  const shakeAmount = state.shake * THREE.MathUtils.lerp(0.06, 0.16, state.currentChaos / 100);
  const shakeX = Math.sin(elapsed * 39.0) * shakeAmount;
  const shakeZ = Math.cos(elapsed * 31.0) * shakeAmount;

  camera.position.x = THREE.MathUtils.damp(camera.position.x, target.x + 8.7, 2.4, dt) + shakeX;
  camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.3, 2.4, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, target.z + 8.8, 2.4, dt) + shakeZ;
  camera.lookAt(target);
}

function updateFpsCamera() {
  const player = view.player;
  const fpsCamera = view.fpsCamera;
  const eyeX = player.position.x;
  const eyeY = 1.55;
  const eyeZ = player.position.z;
  fpsCamera.position.set(eyeX, eyeY, eyeZ);
  const cp = Math.cos(state.pitch);
  const lookX = eyeX + Math.sin(state.yaw) * cp;
  const lookY = eyeY + Math.sin(state.pitch);
  const lookZ = eyeZ + Math.cos(state.yaw) * cp;
  fpsCamera.lookAt(lookX, lookY, lookZ);
}

function updateChaosObjects(elapsed) {
  const sinceStart = state.started ? elapsed - state.chaosStartedAt : -10;

  view.chaosItems.forEach((item) => {
    const reveal = smoothstep(item.delay, item.delay + 1.35, sinceStart);
    const object = item.object;

    if (!state.started && !item.resolving) {
      object.visible = false;
      if (item.trail) item.trail.visible = false;
      return;
    }

    if (item.resolving) {
      const t = smoothstep(item.resolveAt, item.resolveAt + 1.15, elapsed);
      object.visible = true;
      object.position.lerpVectors(item.resolveStart, item.resolveTarget, t);
      if (item.kind === "door") {
        object.rotation.y = THREE.MathUtils.lerp(item.resolveStartRotation.y, 0, t);
        object.rotation.z = THREE.MathUtils.lerp(item.resolveStartRotation.z, 0, t);
      } else {
        object.scale.copy(item.baseScale).multiplyScalar(Math.max(0.02, 1 - t * 0.86));
      }
      if (item.trail) {
        item.trail.visible = false;
      }
      if (t >= 1 && item.kind !== "door") {
        object.visible = false;
      }
      return;
    }

    object.visible = reveal > 0.01;
    if (!object.visible) {
      if (item.trail) item.trail.visible = false;
      return;
    }

    object.scale.copy(item.baseScale).multiplyScalar(0.35 + reveal * 0.65);

    if (item.kind === "mail") {
      object.position.lerpVectors(item.start, item.target, reveal);
      const chaosLevel = state.currentChaos / 100;
      const blockade = smoothstep(0.58, 0.82, chaosLevel);
      const orbit = smoothstep(0.82, 0.96, chaosLevel);
      if (blockade > 0) {
        object.position.lerp(item.blockTarget, blockade * 0.56 * reveal);
      }
      if (orbit > 0) {
        const angle = elapsed * (0.78 + item.bob * 0.16) + item.seed;
        view.orbitVector.set(
          item.orbitCenter.x + Math.cos(angle) * randomRange(item.seed, 1.2, 2.4),
          item.orbitCenter.y + Math.sin(angle * 1.6) * 0.36,
          item.orbitCenter.z + Math.sin(angle) * randomRange(item.seed + 2, 0.65, 1.35)
        );
        object.position.lerp(view.orbitVector, orbit * 0.68);
      }
      object.position.y += Math.sin(elapsed * item.bob + item.seed) * 0.045 * reveal;
      object.rotation.z = Math.sin(elapsed * 2 + item.seed) * 0.12 * reveal;
      return;
    }

    if (item.kind === "ping" && reveal > 0.92) {
      const angle = elapsed * item.speed + item.seed;
      object.position.set(
        item.center.x + Math.cos(angle) * item.radius,
        item.center.y + Math.sin(angle * 1.7) * 0.28,
        item.center.z + Math.sin(angle) * item.radius * 0.36
      );
      if (item.trail) {
        item.trail.visible = true;
        item.trail.geometry.setFromPoints([object.position, new THREE.Vector3(3.18, 1.56, 0.86)]);
      }
      return;
    }

    object.position.lerpVectors(item.start, item.target, reveal);
    if (item.kind === "door") {
      object.rotation.y = THREE.MathUtils.lerp(0, item.chaosRotation, reveal);
      object.rotation.z = THREE.MathUtils.lerp(0, Math.sin(elapsed * 4 + item.seed) * 0.035, reveal);
    } else {
      object.position.y += Math.sin(elapsed * item.bob + item.seed) * 0.045 * reveal;
      object.rotation.z = Math.sin(elapsed * 2 + item.seed) * 0.1 * reveal;
    }
  });
}

function updateCelebration(elapsed) {
  const active = state.mode === "complete" && state.winStartedAt > 0 && elapsed - state.winStartedAt < 5;
  view.celebrationItems.forEach((item, index) => {
    const object = item.object;
    object.visible = active;
    if (!active) {
      return;
    }
    const age = elapsed - state.winStartedAt + index * 0.045;
    const t = (age % 2.2) / 2.2;
    const arc = Math.sin(t * Math.PI);
    object.position.set(
      item.start.x + item.spread.x * (t - 0.15),
      item.start.y + item.spread.y * arc + t * 0.8,
      item.start.z + item.spread.z * (t - 0.2)
    );
    object.rotation.x = age * 3.2 + item.seed;
    object.rotation.y = age * 2.1;
    object.rotation.z = age * 4.4;
    const size = 0.75 + arc * 0.45;
    object.scale.setScalar(size);
  });
}

function updateEnvironment(dt, elapsed) {
  const chaos = THREE.MathUtils.clamp((state.currentChaos - 12) / 88, 0, 1);
  const pulse = state.started && state.mode !== "complete" ? Math.sin(elapsed * 5) * 0.08 * chaos : 0;

  view.ambientLight.intensity = THREE.MathUtils.lerp(1.58, 0.66, chaos);
  view.sunLight.intensity = THREE.MathUtils.lerp(1.92, 0.88, chaos) + pulse;
  view.sunLight.color.copy(view.warmColor).lerp(view.coolColor, chaos);
  view.rimLight.intensity = THREE.MathUtils.lerp(0.65, 2.2, chaos);
  view.scene.fog.color.copy(view.calmFog).lerp(view.chaosFog, chaos);

  if (view.roomParts.backWall) view.roomParts.backWall.position.z = THREE.MathUtils.lerp(-6.05, -5.7, chaos);
  if (view.roomParts.leftWall) view.roomParts.leftWall.position.x = THREE.MathUtils.lerp(-9.05, -8.8, chaos);

  if (view.roomParts.blinds) {
    view.roomParts.blinds.forEach((blind, index) => {
      const stagger = chaos * 0.42 * (1 + index * 0.08);
      blind.position.y = blind.userData.baseY - stagger;
      blind.rotation.x = chaos * 0.28;
    });
  }

  view.stationMarkers.forEach((marker) => {
    const active = getUnresolvedByStation(marker.userData.station);
    const targetY = active && state.started ? 0.045 + Math.sin(elapsed * 4) * 0.02 : 0.025;
    marker.position.y = THREE.MathUtils.damp(marker.position.y, targetY, 8, dt);
    marker.material.opacity = active && state.started ? 0.3 + Math.sin(elapsed * 4) * 0.08 : 0.12;
  });

  updateManagerFace(chaos);
}

function updateManagerFace(chaos) {
  let key = "calm";
  if (state.mode === "complete") {
    key = "complete";
  } else if (chaos > 0.72) {
    key = "chaos";
  } else if (state.started) {
    key = "focus";
  }

  Object.entries(view.roomParts.managerFaces ?? {}).forEach(([faceKey, face]) => {
    face.visible = faceKey === key;
  });
  if (refs.managerAvatar) {
    refs.managerAvatar.textContent = { calm: "..", focus: ">>", chaos: "!!", complete: "OK" }[key];
  }
}

function updateStationPrompt() {
  if (!state.started || refs.managerModal.hidden === false) {
    state.nearSituationId = null;
    refs.actionToast.classList.remove("show");
    refs.actionToast.setAttribute("aria-hidden", "true");
    return;
  }

  let nearest = null;
  let nearestDistance = Infinity;
  scenario.situations.forEach((situation) => {
    if (state.resolved.has(situation.id)) return;
    const station = stations[situation.station];
    const distance = view.player.position.distanceTo(station.position);
    if (distance < nearestDistance) {
      nearest = situation;
      nearestDistance = distance;
    }
  });

  if (nearest && nearestDistance < 1.65) {
    state.nearSituationId = nearest.id;
    const plan = actionPlans[nearest.id];
    refs.actionCopy.textContent = `${plan?.button ?? "Resolve"}: ${nearest.title}`;
    refs.actionToast.classList.add("show");
    refs.actionToast.setAttribute("aria-hidden", "false");
  } else {
    state.nearSituationId = null;
    refs.actionToast.classList.remove("show");
    refs.actionToast.setAttribute("aria-hidden", "true");
  }
}

function updateObjective(elapsed) {
  if (!state.started) {
    refs.objectiveTitle.textContent = "Start Monday";
    if (elapsed > state.copyLockedUntil) {
      refs.managerCopy.textContent = scenario.managerNarration.calm;
    }
    return;
  }

  if (state.mode === "complete") {
    refs.objectiveTitle.textContent = "Office calm";
    return;
  }

  const situation = state.nearSituationId ? findSituation(state.nearSituationId) : getNextUnresolvedSituation();
  if (!situation) {
    return;
  }
  const plan = actionPlans[situation.id];
  refs.objectiveTitle.textContent = plan?.objective ?? situation.title;
  if (elapsed > state.copyLockedUntil) {
    refs.managerCopy.textContent = state.nearSituationId
      ? `At ${stations[situation.station].label}: ${plan?.button ?? "resolve"} to cool this cluster.`
      : plan?.cue ?? situation.action;
  }
}

