import { THREE, view } from "./engine.js";

export function smoothstep(edge0, edge1, value) {
  const x = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

export function randomRange(seed, min, max) {
  const x = Math.sin(seed * 999.91) * 43758.5453;
  const n = x - Math.floor(x);
  return min + (max - min) * n;
}

export function cube(name, size, position, material, parent, shadows = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  (parent ?? view.world).add(mesh);
  return mesh;
}

export function createMaterials() {
  const texture = (base, accent, repeatX = 1, repeatY = 1) => makePixelTexture(base, accent, repeatX, repeatY);
  return {
    floor: new THREE.MeshLambertMaterial({ map: texture("#9d6236", "#bd7844", 8, 5) }),
    floorLine: new THREE.MeshLambertMaterial({ color: "#bd7844" }),
    floorLineDark: new THREE.MeshLambertMaterial({ color: "#7c4a2d" }),
    wall: new THREE.MeshLambertMaterial({ map: texture("#6d5040", "#7c5b48", 5, 3) }),
    wallDark: new THREE.MeshLambertMaterial({ map: texture("#574237", "#382b26", 4, 4) }),
    trim: new THREE.MeshLambertMaterial({ color: "#2a1b14" }),
    blind: new THREE.MeshLambertMaterial({ color: "#8a5a34" }),
    window: new THREE.MeshLambertMaterial({ color: "#9fd0e8", transparent: true, opacity: 0.68 }),
    cityA: new THREE.MeshLambertMaterial({ color: "#b2c2d2" }),
    cityB: new THREE.MeshLambertMaterial({ color: "#d4b7a2" }),
    calendarPanel: new THREE.MeshLambertMaterial({ color: "#244d4f" }),
    notePaper: new THREE.MeshLambertMaterial({ color: "#ead7ae" }),
    noteOrange: new THREE.MeshLambertMaterial({ color: "#db7850" }),
    noteBlue: new THREE.MeshLambertMaterial({ color: "#81b9bf" }),
    shelf: new THREE.MeshLambertMaterial({ color: "#6c4325" }),
    desk: new THREE.MeshLambertMaterial({ map: texture("#8e552f", "#b0703d", 3, 1) }),
    deskDark: new THREE.MeshLambertMaterial({ color: "#3a2318" }),
    mug: new THREE.MeshLambertMaterial({ color: "#221713" }),
    pot: new THREE.MeshLambertMaterial({ color: "#726257" }),
    leaf: new THREE.MeshLambertMaterial({ color: "#80b55f" }),
    monitorCase: new THREE.MeshLambertMaterial({ color: "#222c2d" }),
    monitorScreen: new THREE.MeshBasicMaterial({ color: "#123232" }),
    cabinet: new THREE.MeshLambertMaterial({ color: "#50504a" }),
    cabinetFace: new THREE.MeshLambertMaterial({ color: "#74736a" }),
    paperDark: new THREE.MeshLambertMaterial({ color: "#211711" }),
    sofa: new THREE.MeshLambertMaterial({ color: "#2f6d68" }),
    sofaDark: new THREE.MeshLambertMaterial({ color: "#214944" }),
    rug: new THREE.MeshLambertMaterial({ color: "#b7a383" }),
    cart: new THREE.MeshLambertMaterial({ color: "#47494a" }),
    tray: new THREE.MeshLambertMaterial({ color: "#c08a47" }),
    trayHot: new THREE.MeshLambertMaterial({ color: "#e2a458" }),
    clock: new THREE.MeshLambertMaterial({ color: "#d7ccb3" }),
    shadow: new THREE.MeshBasicMaterial({ color: "#1b120f" }),
    frame: new THREE.MeshLambertMaterial({ color: "#6a472e" }),
    lampStand: new THREE.MeshLambertMaterial({ color: "#282621" }),
    lampShade: new THREE.MeshLambertMaterial({ color: "#f2d9a2" }),
    marker: new THREE.MeshBasicMaterial({ color: "#f8bb54", transparent: true, opacity: 0.12 }),
    playerShadow: new THREE.MeshBasicMaterial({ color: "#130d0b", transparent: true, opacity: 0.42 }),
    playerPants: new THREE.MeshLambertMaterial({ color: "#1d2530" }),
    playerShirt: new THREE.MeshLambertMaterial({ color: "#e8e1d2" }),
    playerSkin: new THREE.MeshLambertMaterial({ color: "#b87543" }),
    playerHair: new THREE.MeshLambertMaterial({ color: "#553018" }),
    doorBlue: new THREE.MeshLambertMaterial({ color: "#4a8295" }),
    doorOrange: new THREE.MeshLambertMaterial({ color: "#d87646" }),
    gold: new THREE.MeshLambertMaterial({ color: "#f8bb54" }),
    taskCube: new THREE.MeshLambertMaterial({ color: "#a6e186" }),
    taskCubeBlue: new THREE.MeshLambertMaterial({ color: "#77b9ee" })
  };
}

function makePixelTexture(base, accent, repeatX, repeatY) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = accent;
  for (let i = 0; i < 24; i += 1) {
    const x = Math.floor(randomRange(i + base.length, 0, 8)) * 4;
    const y = Math.floor(randomRange(i + accent.length, 0, 8)) * 4;
    ctx.fillRect(x, y, 4, 4);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestFilter;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createIconTextures() {
  return {
    mail: makeIconTexture(drawMailIcon),
    chatPurple: makeIconTexture((ctx) => drawChatIcon(ctx, "#c67bee")),
    chatOrange: makeIconTexture((ctx) => drawChatIcon(ctx, "#ef8b52")),
    doc: makeIconTexture(drawDocIcon),
    task: makeIconTexture(drawTaskIcon)
  };
}

function makeIconTexture(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function drawMailIcon(ctx) {
  ctx.fillStyle = "#00000000";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#f4e7cc";
  ctx.fillRect(4, 8, 24, 16);
  ctx.fillStyle = "#d19d67";
  ctx.fillRect(4, 8, 24, 3);
  ctx.fillStyle = "#815032";
  ctx.fillRect(6, 12, 2, 2);
  ctx.fillRect(24, 12, 2, 2);
  ctx.fillRect(8, 14, 2, 2);
  ctx.fillRect(22, 14, 2, 2);
  ctx.fillRect(10, 16, 12, 2);
  ctx.fillStyle = "#fff6df";
  ctx.fillRect(7, 10, 18, 2);
}

function drawChatIcon(ctx, color) {
  ctx.fillStyle = "#00000000";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = color;
  ctx.fillRect(4, 8, 24, 14);
  ctx.fillRect(9, 22, 7, 4);
  ctx.fillStyle = "#fff2dc";
  ctx.fillRect(9, 13, 4, 3);
  ctx.fillRect(15, 13, 4, 3);
  ctx.fillRect(21, 13, 4, 3);
}

function drawDocIcon(ctx) {
  ctx.fillStyle = "#00000000";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#f6eed7";
  ctx.fillRect(8, 4, 16, 24);
  ctx.fillStyle = "#c9b795";
  ctx.fillRect(19, 4, 5, 5);
  ctx.fillStyle = "#6e8297";
  ctx.fillRect(11, 13, 10, 2);
  ctx.fillRect(11, 18, 8, 2);
  ctx.fillRect(11, 23, 11, 2);
}

function drawTaskIcon(ctx) {
  ctx.fillStyle = "#00000000";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#a6e186";
  ctx.fillRect(6, 6, 20, 20);
  ctx.fillStyle = "#255445";
  ctx.fillRect(10, 16, 4, 4);
  ctx.fillRect(14, 20, 4, 4);
  ctx.fillRect(18, 12, 4, 8);
  ctx.fillRect(22, 10, 4, 4);
}

export function createIconSprite(kind, scale = 0.5) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: view.iconTextures[kind],
      transparent: true,
      depthWrite: false
    })
  );
  sprite.scale.set(scale, scale, scale);
  return sprite;
}

export function createTextSprite(text, options = {}) {
  const width = options.width ?? 128;
  const height = options.height ?? 32;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = options.color ?? "#fff1c8";
  ctx.font = `900 ${Math.floor(height * 0.54)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(1, 0.3, 1);
  return sprite;
}
