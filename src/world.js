import { THREE, view } from "./engine.js";
import { cube, createIconSprite, createTextSprite, randomRange } from "./assets.js";
import { stations } from "./config.js";

export function buildLighting() {
  view.ambientLight = new THREE.HemisphereLight("#fff4cb", "#4c3026", 1.58);
  view.scene.add(view.ambientLight);

  view.sunLight = new THREE.DirectionalLight("#ffe0a3", 1.92);
  view.sunLight.position.set(-6, 8, 5);
  view.sunLight.castShadow = true;
  view.sunLight.shadow.mapSize.set(1024, 1024);
  view.sunLight.shadow.camera.near = 1;
  view.sunLight.shadow.camera.far = 25;
  view.sunLight.shadow.camera.left = -10;
  view.sunLight.shadow.camera.right = 10;
  view.sunLight.shadow.camera.top = 10;
  view.sunLight.shadow.camera.bottom = -10;
  view.scene.add(view.sunLight);

  view.rimLight = new THREE.PointLight("#75e8ff", 0.8, 12);
  view.rimLight.position.set(4, 3, 1.4);
  view.scene.add(view.rimLight);
}

export function registerObstacles() {
  const pad = 0.18;
  const add = (cx, cz, sx, sz) => {
    view.obstacles.push({
      minX: cx - sx / 2 - pad,
      maxX: cx + sx / 2 + pad,
      minZ: cz - sz / 2 - pad,
      maxZ: cz + sz / 2 + pad
    });
  };
  add(3.25, 1.225, 3.85, 1.55);
  add(7.49, -2.08, 1.36, 0.72);
  add(-5.15, 1.16, 2.45, 0.86);
  add(-3.55, 2.45, 1.35, 0.92);
  add(-6.0, 3.74, 3.9, 1.05);
  add(-6.95, -0.18, 0.52, 0.52);
}

export function collidesAt(x, z, radius) {
  for (const o of view.obstacles) {
    if (x + radius > o.minX && x - radius < o.maxX && z + radius > o.minZ && z - radius < o.maxZ) {
      return true;
    }
  }
  return false;
}

export function buildOffice() {
  const m = view.materials;
  cube("floor", [18, 0.24, 12], [0, -0.12, 0], m.floor);

  for (let i = 0; i < 19; i += 1) {
    const z = -5.4 + i * 0.6;
    const mat = i % 2 === 0 ? m.floorLine : m.floorLineDark;
    cube("floor-plank", [17.6, 0.025, 0.035], [0, 0.01, z], mat, view.world, false);
  }

  view.roomParts.backWall = cube("back-wall", [18.2, 4.5, 0.3], [0, 2.14, -6.05], m.wall);
  view.roomParts.leftWall = cube("left-wall", [0.3, 4.5, 12.2], [-9.05, 2.14, 0], m.wallDark);
  cube("ceiling-trim", [18.2, 0.18, 0.28], [0, 4.26, -5.78], m.trim);
  cube("left-baseboard", [0.36, 0.2, 12.2], [-8.88, 0.22, 0], m.trim);
  cube("back-baseboard", [18.2, 0.2, 0.34], [0, 0.22, -5.84], m.trim);

  buildWindow();
  buildCalendarWall();
  buildMailroom();
  buildDesk();
  buildFilingCabinets();
  buildLounge();
  buildSortingCart();
  buildDecor();
  buildStationMarkers();
}

function buildWindow() {
  const m = view.materials;
  const frameX = -8.84;
  cube("window-glass", [0.08, 2.55, 3.95], [frameX, 2.54, -1.98], m.window);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -3.27], m.trim);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -2.0], m.trim);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -0.72], m.trim);
  cube("window-frame-h", [0.12, 0.07, 3.95], [frameX + 0.01, 3.45, -1.98], m.trim);
  cube("window-frame-h", [0.12, 0.07, 3.95], [frameX + 0.01, 1.66, -1.98], m.trim);

  for (let i = 0; i < 9; i += 1) {
    const y = 3.64 - i * 0.22;
    const blind = cube("window-blind", [0.1, 0.04, 3.85], [frameX + 0.04, y, -1.98], m.blind, view.world, false);
    blind.userData.baseY = y;
    view.roomParts.blinds ??= [];
    view.roomParts.blinds.push(blind);
  }

  for (let i = 0; i < 9; i += 1) {
    const h = 0.45 + randomRange(i, 0, 1.2);
    const z = -3.45 + i * 0.42;
    cube("city-block", [0.08, h, 0.28], [-9.25, 0.72 + h * 0.5, z], i % 2 ? m.cityA : m.cityB, view.world, false);
  }
}

function buildCalendarWall() {
  const m = view.materials;
  const days = ["MON", "TUE", "WED", "THU", "FRI"];
  view.roomParts.calendarCards = [];
  for (let i = 0; i < days.length; i += 1) {
    const x = -3.55 + i * 1.48;
    cube("calendar-panel", [1.28, 2.45, 0.12], [x, 2.15, -5.74], m.calendarPanel);
    const label = createTextSprite(days[i], { width: 96, height: 28, color: "#fff1c8", background: "rgba(0,0,0,0)" });
    label.position.set(x, 3.36, -5.63);
    label.scale.set(0.78, 0.23, 1);
    view.world.add(label);

    for (let j = 0; j < 3; j += 1) {
      const card = cube(
        "calendar-note",
        [0.46 + randomRange(i * 8 + j, 0, 0.22), 0.05, 0.32],
        [x + randomRange(i * 13 + j, -0.33, 0.33), 1.42 + j * 0.48, -5.62],
        j === 1 ? m.noteOrange : m.notePaper,
        view.world,
        false
      );
      card.rotation.z = randomRange(i * 4 + j, -0.02, 0.02);
      view.roomParts.calendarCards.push(card);
    }
  }
}

function buildMailroom() {
  const m = view.materials;
  cube("mailroom-shelf", [3.0, 2.35, 0.34], [5.9, 2.02, -5.42], m.shelf);
  cube("mailroom-shelf-top", [3.18, 0.18, 0.52], [5.9, 3.25, -5.2], m.trim);
  const label = createTextSprite("MAILROOM", { width: 150, height: 30, color: "#f8bb54", background: "rgba(0,0,0,0)" });
  label.position.set(5.9, 3.58, -5.56);
  label.scale.set(1.15, 0.24, 1);
  view.world.add(label);

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const x = 4.82 + col * 0.72;
      const y = 1.35 + row * 0.56;
      cube("mail-cubby", [0.58, 0.08, 0.4], [x, y, -5.02], m.trim, view.world, false);
      const envelope = createIconSprite("mail", 0.34 + randomRange(row * 7 + col, 0, 0.1));
      envelope.position.set(x, y + 0.17, -4.82);
      view.world.add(envelope);
    }
  }
}

function buildDesk() {
  const m = view.materials;
  cube("desk-top", [3.75, 0.32, 1.22], [3.25, 0.9, 1.15], m.desk);
  cube("desk-front", [3.85, 0.62, 0.25], [3.25, 0.45, 1.78], m.deskDark);
  cube("desk-leg", [0.22, 0.82, 0.2], [1.55, 0.45, 0.62], m.deskDark);
  cube("desk-leg", [0.22, 0.82, 0.2], [4.95, 0.45, 0.62], m.deskDark);
  cube("desk-mug", [0.28, 0.34, 0.28], [4.72, 1.19, 1.18], m.mug);
  cube("desk-plant-pot", [0.34, 0.3, 0.34], [2.02, 1.18, 0.92], m.pot);
  buildPlantLeaves(2.02, 1.43, 0.92, 0.42);

  cube("monitor-back", [1.35, 0.9, 0.18], [3.18, 1.44, 0.72], m.monitorCase);
  cube("monitor-screen", [1.05, 0.58, 0.08], [3.18, 1.45, 0.83], m.monitorScreen);
  view.roomParts.managerFaces = {};
  const faces = [
    ["calm", "..", "#aaf6dc"],
    ["focus", ">>", "#f8bb54"],
    ["chaos", "!!", "#ff9b89"],
    ["gameover", "XX", "#ff8a7a"]
  ];
  faces.forEach(([key, text, color]) => {
    const face = createTextSprite(text, { width: 72, height: 32, color, background: "rgba(0,0,0,0)" });
    face.position.set(3.18, 1.46, 0.89);
    face.scale.set(0.52, 0.24, 1);
    face.visible = key === "calm";
    view.roomParts.managerFaces[key] = face;
    view.world.add(face);
  });
  const label = createTextSprite("OFFICE MANAGER", { width: 180, height: 26, color: "#f8dfb9", background: "rgba(0,0,0,0)" });
  label.position.set(3.18, 1.96, 0.87);
  label.scale.set(1.05, 0.18, 1);
  view.world.add(label);
}

function buildFilingCabinets() {
  const m = view.materials;
  for (let stack = 0; stack < 2; stack += 1) {
    const x = 7.1 + stack * 0.78;
    cube("filing-cabinet", [0.58, 2.35, 0.72], [x, 1.28, -2.08], m.cabinet);
    for (let drawer = 0; drawer < 4; drawer += 1) {
      cube("filing-drawer", [0.48, 0.08, 0.12], [x, 0.55 + drawer * 0.5, -1.68], m.cabinetFace, view.world, false);
      cube("filing-handle", [0.22, 0.05, 0.05], [x, 0.55 + drawer * 0.5, -1.61], m.paperDark, view.world, false);
    }
  }
}

function buildLounge() {
  const m = view.materials;
  cube("rug", [3.1, 0.04, 2.0], [-3.6, 0.03, 1.75], m.rug, view.world, false);
  cube("sofa-base", [2.05, 0.55, 0.78], [-5.15, 0.48, 1.15], m.sofa);
  cube("sofa-back", [2.12, 0.95, 0.28], [-5.15, 0.86, 0.75], m.sofaDark);
  cube("sofa-arm", [0.25, 0.72, 0.86], [-6.25, 0.64, 1.16], m.sofaDark);
  cube("sofa-arm", [0.25, 0.72, 0.86], [-4.05, 0.64, 1.16], m.sofaDark);
  cube("coffee-table-top", [1.35, 0.16, 0.92], [-3.55, 0.38, 2.45], m.desk);
  cube("coffee-table-leg", [0.12, 0.34, 0.12], [-4.08, 0.18, 2.12], m.deskDark);
  cube("coffee-table-leg", [0.12, 0.34, 0.12], [-3.02, 0.18, 2.78], m.deskDark);
  cube("book-stack", [0.58, 0.09, 0.42], [-3.38, 0.52, 2.28], m.notePaper);
  cube("book-stack", [0.52, 0.08, 0.36], [-3.36, 0.62, 2.26], m.noteBlue);
  cube("coffee-mug", [0.24, 0.26, 0.24], [-4.08, 0.54, 2.66], m.mug);
}

function buildSortingCart() {
  const m = view.materials;
  cube("cart-base", [3.9, 0.12, 1.05], [-6.0, 0.54, 3.74], m.cart);
  cube("cart-leg", [0.12, 0.82, 0.12], [-7.76, 0.22, 3.36], m.cart);
  cube("cart-leg", [0.12, 0.82, 0.12], [-4.24, 0.22, 4.1], m.cart);
  const labels = ["ACTION", "DELEGATE", "SOMEDAY", "TRASH"];
  for (let i = 0; i < 4; i += 1) {
    const x = -7.3 + i * 0.86;
    cube("mail-tray", [0.72, 0.28, 0.82], [x, 0.8, 3.72], i === 0 ? m.trayHot : m.tray, view.world, false);
    const trayLabel = createTextSprite(labels[i], { width: 110, height: 26, color: "#2a190f", background: "rgba(248,187,84,0.74)" });
    trayLabel.position.set(x, 1.02, 4.15);
    trayLabel.scale.set(0.58, 0.16, 1);
    view.world.add(trayLabel);
  }
}

function buildDecor() {
  const m = view.materials;
  cube("clock-face", [0.08, 0.75, 0.75], [7.5, 3.35, -5.6], m.clock);
  cube("clock-hand", [0.09, 0.05, 0.28], [7.46, 3.38, -5.54], m.shadow, view.world, false);
  cube("clock-hand", [0.09, 0.04, 0.2], [7.47, 3.47, -5.54], m.shadow, view.world, false).rotation.x = 0.55;

  cube("frame", [0.08, 0.9, 1.15], [8.0, 2.45, -3.85], m.frame);
  cube("frame-art", [0.09, 0.62, 0.86], [7.95, 2.45, -3.85], m.noteBlue, view.world, false);

  cube("plant-pot-big", [0.52, 0.46, 0.52], [-6.95, 0.25, -0.18], m.pot);
  buildPlantLeaves(-6.95, 0.64, -0.18, 0.82);
  cube("plant-pot-tall", [0.54, 0.46, 0.54], [-2.05, 0.25, -4.25], m.pot);
  buildPlantLeaves(-2.05, 0.78, -4.25, 1.2);

  cube("lamp-stand", [0.08, 0.95, 0.08], [-5.95, 1.01, -0.52], m.lampStand);
  cube("lamp-shade", [0.62, 0.45, 0.62], [-5.95, 1.72, -0.52], m.lampShade);
}

function buildPlantLeaves(x, y, z, scale) {
  const m = view.materials;
  for (let i = 0; i < 7; i += 1) {
    const leaf = cube("plant-leaf", [0.1 * scale, 0.38 * scale, 0.18 * scale], [x, y, z], m.leaf, view.world, false);
    leaf.rotation.y = i * 0.9;
    leaf.rotation.z = randomRange(i, -0.6, 0.6);
    leaf.position.x += Math.cos(i * 0.9) * 0.17 * scale;
    leaf.position.z += Math.sin(i * 0.9) * 0.17 * scale;
    leaf.position.y += randomRange(i + 20, 0, 0.16) * scale;
  }
}

function buildStationMarkers() {
  const m = view.materials;
  Object.entries(stations).forEach(([key, station]) => {
    const marker = cube(
      `${key}-marker`,
      [1.55, 0.035, 1.55],
      [station.position.x, 0.025, station.position.z],
      m.marker.clone(),
      view.world,
      false
    );
    marker.userData.station = key;
    marker.userData.baseY = marker.position.y;
    view.stationMarkers.push(marker);
  });
}

export function buildPlayer() {
  const m = view.materials;
  view.player = new THREE.Group();
  view.player.position.set(-0.5, 0, 3.45);
  view.player.rotation.y = Math.PI;
  view.world.add(view.player);

  cube("player-shadow", [0.86, 0.04, 0.58], [0, 0.02, 0], m.playerShadow, view.player, false);
  cube("player-left-leg", [0.22, 0.46, 0.24], [-0.16, 0.28, 0], m.playerPants, view.player);
  cube("player-right-leg", [0.22, 0.46, 0.24], [0.16, 0.28, 0], m.playerPants, view.player);
  cube("player-shirt", [0.64, 0.72, 0.34], [0, 0.84, 0], m.playerShirt, view.player);
  cube("player-head", [0.52, 0.48, 0.48], [0, 1.48, 0], m.playerSkin, view.player);
  cube("player-hair", [0.56, 0.22, 0.5], [0, 1.76, -0.03], m.playerHair, view.player);
}

const STATION_BURST_PROFILE = {
  mailroom: {
    spawnCenter: new THREE.Vector3(5.4, 2.3, -5.05),
    spread: new THREE.Vector3(0.7, 0.45, 0.18),
    targetCenter: new THREE.Vector3(5.6, 1.0, -2.1),
    targetSpread: new THREE.Vector3(1.9, 0.85, 2.2),
    kinds: ["mail", "mail", "mail", "mail", "ping", "ping"]
  },
  calendar: {
    spawnCenter: new THREE.Vector3(-1.5, 1.8, -5.62),
    spread: new THREE.Vector3(2.4, 0.6, 0.05),
    targetCenter: new THREE.Vector3(-1.3, 1.4, -5.0),
    targetSpread: new THREE.Vector3(2.6, 0.6, 0.45),
    kinds: ["door", "door", "door", "door"]
  },
  filing: {
    spawnCenter: new THREE.Vector3(7.3, 1.6, -1.55),
    spread: new THREE.Vector3(0.4, 0.55, 0.45),
    targetCenter: new THREE.Vector3(6.5, 0.55, 0.8),
    targetSpread: new THREE.Vector3(2.0, 0.55, 2.6),
    kinds: ["doc", "task", "doc", "task", "doc"]
  }
};

let chaosItemSeq = 0;

export function buildChaosObjects() {
  // Chaos items are now spawned per-situation via addChaosBurst.
  // This function exists so main.js can still call it at boot; it is a no-op.
}

export function addChaosBurst(stationKey, count) {
  const profile = STATION_BURST_PROFILE[stationKey];
  if (!profile) return [];
  const now = view.clock.getElapsedTime();
  const ids = [];

  for (let i = 0; i < count; i += 1) {
    const kind = profile.kinds[i % profile.kinds.length];
    const seed = chaosItemSeq * 17.31 + 4.2;
    const id = `chaos-${chaosItemSeq}`;
    chaosItemSeq += 1;

    const start = new THREE.Vector3(
      profile.spawnCenter.x + randomRange(seed + 1, -profile.spread.x, profile.spread.x),
      profile.spawnCenter.y + randomRange(seed + 2, -profile.spread.y, profile.spread.y),
      profile.spawnCenter.z + randomRange(seed + 3, -profile.spread.z, profile.spread.z)
    );
    const target = new THREE.Vector3(
      profile.targetCenter.x + randomRange(seed + 4, -profile.targetSpread.x, profile.targetSpread.x),
      profile.targetCenter.y + randomRange(seed + 5, -profile.targetSpread.y, profile.targetSpread.y),
      profile.targetCenter.z + randomRange(seed + 6, -profile.targetSpread.z, profile.targetSpread.z)
    );

    let object;
    let extras = {};

    if (kind === "mail") {
      object = createIconSprite("mail", randomRange(seed, 0.38, 0.58));
      extras = {
        blockTarget: new THREE.Vector3(
          randomRange(seed + 33, 2.2, 6.9),
          randomRange(seed + 35, 0.38, 1.2),
          randomRange(seed + 37, 0.25, 3.65)
        ),
        orbitCenter: new THREE.Vector3(3.3, 1.72, 0.94),
        bob: randomRange(seed + 2, 0.8, 1.7)
      };
    } else if (kind === "ping") {
      object = createIconSprite(chaosItemSeq % 2 ? "chatPurple" : "chatOrange", randomRange(seed, 0.42, 0.64));
      extras = {
        center: new THREE.Vector3(3.55, 2.1, 0.6),
        radius: randomRange(seed + 8, 1.0, 2.45),
        speed: randomRange(seed + 12, 0.9, 1.8),
        trail: createTrail(chaosItemSeq)
      };
    } else if (kind === "door") {
      object = createCalendarDoor(chaosItemSeq);
      extras = {
        chaosRotation: randomRange(seed, -0.45, 0.45),
        cleanTarget: new THREE.Vector3(start.x, start.y, -5.54)
      };
    } else if (kind === "doc") {
      object = createIconSprite(chaosItemSeq % 2 ? "doc" : "task", randomRange(seed, 0.44, 0.64));
      extras = { bob: randomRange(seed + 22, 0.7, 1.5) };
    } else if (kind === "task") {
      const m = view.materials;
      object = cube(
        "task-cube",
        [0.33, 0.33, 0.33],
        [start.x, start.y, start.z],
        chaosItemSeq % 2 ? view.materials.taskCube : view.materials.taskCubeBlue,
        view.dynamicRoot
      );
      extras = { bob: randomRange(seed + 27, 0.3, 0.8) };
    }

    const item = {
      id,
      kind,
      station: stationKey,
      object,
      start,
      target,
      spawnedAt: now,
      seed,
      baseScale: object.scale.clone(),
      pulseUntil: 0,
      resolving: false,
      removed: false,
      ...extras
    };

    if (kind !== "task") {
      view.dynamicRoot.add(object);
    }
    if (item.trail) {
      item.trail.visible = false;
      view.dynamicRoot.add(item.trail);
    }

    view.chaosItems.push(item);
    ids.push(id);
  }

  return ids;
}

export function removeChaosItems(ids) {
  if (!ids || ids.length === 0) return;
  const idSet = new Set(ids);
  const now = view.clock.getElapsedTime();

  view.chaosItems.forEach((item, index) => {
    if (!idSet.has(item.id) || item.resolving) return;
    const station = stations[item.station];
    const clean = item.kind === "door" && item.cleanTarget ? item.cleanTarget : station.cleanTarget;
    item.resolving = true;
    item.resolveAt = now + randomRange(index + 99, 0, 0.38);
    item.resolveStart = item.object.position.clone();
    item.resolveStartRotation = item.object.rotation.clone();
    item.resolveTarget = new THREE.Vector3(
      clean.x + randomRange(index + 31, -0.28, 0.28),
      clean.y + randomRange(index + 37, -0.12, 0.18),
      clean.z + randomRange(index + 41, -0.22, 0.22)
    );
  });
}

export function pulseChaosItems(ids) {
  if (!ids || ids.length === 0) return;
  const idSet = new Set(ids);
  const now = view.clock.getElapsedTime();
  view.chaosItems.forEach((item) => {
    if (idSet.has(item.id)) {
      item.pulseUntil = now + 1.4;
    }
  });
}

export function gcChaosItems() {
  const now = view.clock.getElapsedTime();
  for (let i = view.chaosItems.length - 1; i >= 0; i -= 1) {
    const item = view.chaosItems[i];
    if (item.resolving && now > item.resolveAt + 1.6 && !item.removed) {
      item.object.visible = false;
      view.dynamicRoot.remove(item.object);
      if (item.trail) {
        item.trail.visible = false;
        view.dynamicRoot.remove(item.trail);
      }
      item.removed = true;
      view.chaosItems.splice(i, 1);
    }
  }
}

export function buildCelebrationObjects() {
  const m = view.materials;
  const celebrationMaterials = [m.gold, m.taskCube, m.noteBlue, m.noteOrange];
  for (let i = 0; i < 32; i += 1) {
    const object = cube(
      "win-confetti",
      [0.08 + randomRange(i, 0, 0.1), 0.08, 0.08 + randomRange(i + 2, 0, 0.08)],
      [3.18, 1.8, 0.95],
      celebrationMaterials[i % celebrationMaterials.length],
      view.dynamicRoot,
      false
    );
    object.visible = false;
    view.celebrationItems.push({
      object,
      seed: i * 11.73,
      start: new THREE.Vector3(3.18 + randomRange(i + 4, -0.5, 0.5), 1.65 + randomRange(i + 5, -0.2, 0.28), 0.95),
      spread: new THREE.Vector3(randomRange(i + 6, -3.8, 3.8), randomRange(i + 7, 1.5, 3.7), randomRange(i + 8, -2.2, 2.8))
    });
  }
}

function createCalendarDoor(index) {
  const m = view.materials;
  const group = new THREE.Group();
  cube("door-panel", [0.64, 1.28, 0.12], [0, 0, 0], index % 2 ? m.doorBlue : m.doorOrange, group);
  cube("door-top", [0.72, 0.1, 0.16], [0, 0.66, 0.02], m.trim, group, false);
  cube("door-side", [0.08, 1.36, 0.16], [-0.36, 0, 0.02], m.trim, group, false);
  cube("door-side", [0.08, 1.36, 0.16], [0.36, 0, 0.02], m.trim, group, false);
  cube("door-knob", [0.08, 0.08, 0.08], [0.22, -0.05, 0.1], m.gold, group, false);
  return group;
}

function createTrail(index) {
  const material = new THREE.LineBasicMaterial({
    color: index % 2 ? "#c67bee" : "#ef9a58",
    transparent: true,
    opacity: 0.54
  });
  const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  return new THREE.Line(geometry, material);
}
