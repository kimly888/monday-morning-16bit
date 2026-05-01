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
    ["complete", "OK", "#a6e186"]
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

export function buildChaosObjects() {
  const m = view.materials;
  for (let i = 0; i < 47; i += 1) {
    const sprite = createIconSprite("mail", randomRange(i, 0.38, 0.58));
    const start = new THREE.Vector3(5.4 + randomRange(i, -0.6, 0.6), 2.5 + randomRange(i + 3, -0.4, 0.45), -5.05);
    const target = new THREE.Vector3(randomRange(i + 7, 3.8, 7.5), randomRange(i + 11, 0.45, 2.05), randomRange(i + 17, -4.45, 0.2));
    addChaosItem({
      kind: "mail",
      station: "mailroom",
      object: sprite,
      start,
      target,
      blockTarget: new THREE.Vector3(randomRange(i + 33, 2.2, 6.9), randomRange(i + 35, 0.38, 1.2), randomRange(i + 37, 0.25, 3.65)),
      orbitCenter: new THREE.Vector3(3.3, 1.72, 0.94),
      delay: i * 0.025,
      bob: randomRange(i + 2, 0.8, 1.7)
    });
  }

  for (let i = 0; i < 12; i += 1) {
    const sprite = createIconSprite(i % 2 ? "chatPurple" : "chatOrange", randomRange(i, 0.42, 0.64));
    const center = new THREE.Vector3(3.55, 2.1, 0.6);
    addChaosItem({
      kind: "ping",
      station: "mailroom",
      object: sprite,
      start: new THREE.Vector3(3.25, 1.8, 0.9),
      target: new THREE.Vector3(3.25, 2.2, 0.9),
      center,
      radius: randomRange(i + 8, 1.0, 2.45),
      speed: randomRange(i + 12, 0.9, 1.8),
      delay: 0.5 + i * 0.08,
      trail: createTrail(i)
    });
  }

  for (let i = 0; i < 6; i += 1) {
    const door = createCalendarDoor(i);
    const start = new THREE.Vector3(-3.1 + i * 0.76, 1.45, -5.66);
    const target = new THREE.Vector3(-2.8 + randomRange(i, -0.4, 0.85), 1.36 + randomRange(i + 2, -0.12, 0.62), -4.85 + randomRange(i + 5, -0.05, 0.3));
    addChaosItem({
      kind: "door",
      station: "calendar",
      object: door,
      start,
      target,
      cleanTarget: new THREE.Vector3(-3.2 + i * 0.76, 1.48, -5.54),
      delay: 0.22 + i * 0.13,
      chaosRotation: randomRange(i, -0.45, 0.45)
    });
  }

  for (let i = 0; i < 7; i += 1) {
    const doc = createIconSprite(i % 2 ? "doc" : "task", randomRange(i, 0.44, 0.64));
    addChaosItem({
      kind: "doc",
      station: "filing",
      object: doc,
      start: new THREE.Vector3(7.3 + randomRange(i, -0.3, 0.22), 1.5 + randomRange(i + 2, -0.2, 0.6), -1.65),
      target: new THREE.Vector3(randomRange(i + 14, 5.6, 7.85), randomRange(i + 16, 0.42, 1.0), randomRange(i + 18, -1.25, 2.9)),
      delay: 0.75 + i * 0.09,
      bob: randomRange(i + 22, 0.7, 1.5)
    });
  }

  for (let i = 0; i < 9; i += 1) {
    const cubeItem = cube("task-cube", [0.33, 0.33, 0.33], [2.3, 1.35, 0.8], i % 2 ? m.taskCube : m.taskCubeBlue, view.dynamicRoot);
    addChaosItem({
      kind: "task",
      station: "filing",
      object: cubeItem,
      start: new THREE.Vector3(2.3 + randomRange(i, -0.3, 0.4), 1.35 + randomRange(i + 1, -0.1, 0.2), 0.8),
      target: new THREE.Vector3(randomRange(i + 21, 1.0, 5.4), 0.28, randomRange(i + 24, 0.2, 3.7)),
      delay: 0.95 + i * 0.07,
      bob: randomRange(i + 27, 0.3, 0.8)
    });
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

function addChaosItem(item) {
  item.object.visible = false;
  item.baseScale = item.object.scale.clone();
  item.seed = view.chaosItems.length * 17.31 + 4.2;
  view.dynamicRoot.add(item.object);
  if (item.trail) {
    item.trail.visible = false;
    view.dynamicRoot.add(item.trail);
  }
  view.chaosItems.push(item);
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
