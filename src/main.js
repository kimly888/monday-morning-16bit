const THREE_URL = "../vendor/three.module.js";

const refs = {
  canvas: document.querySelector("#game-canvas"),
  boot: document.querySelector("#boot"),
  chaosValue: document.querySelector("#chaosValue"),
  chaosBar: document.querySelector("#chaosBar"),
  noiseValue: document.querySelector("#noiseValue"),
  noiseBar: document.querySelector("#noiseBar"),
  connectorList: document.querySelector("#connectorList"),
  connectorStatus: document.querySelector("#connectorStatus"),
  situationCards: document.querySelector("#situationCards"),
  dockCount: document.querySelector("#dockCount"),
  dockLabel: document.querySelector("#dockLabel"),
  objectiveTitle: document.querySelector("#objectiveTitle"),
  managerCopy: document.querySelector("#managerCopy"),
  managerLine: document.querySelector("#managerLine"),
  managerAvatar: document.querySelector(".manager-avatar"),
  startButton: document.querySelector("#startButton"),
  startButtonText: document.querySelector("#startButtonText"),
  actionToast: document.querySelector("#actionToast"),
  actionCopy: document.querySelector("#actionCopy"),
  managerModal: document.querySelector("#managerModal"),
  closeModal: document.querySelector("#closeModal"),
  modalTitle: document.querySelector("#modalTitle"),
  modalWhy: document.querySelector("#modalWhy"),
  modalAction: document.querySelector("#modalAction"),
  miniActions: document.querySelector("#miniActions"),
  modalDraft: document.querySelector("#modalDraft"),
  approveButton: document.querySelector("#approveButton"),
  roomFlash: document.querySelector("#roomFlash"),
  winBanner: document.querySelector("#winBanner"),
  viewHintCopy: document.querySelector("#viewHintCopy")
};

const fallbackScenario = {
  calm: {
    chaos: 18,
    connectors: { email: 12, calendar: 5, tasks: 8, messages: 3, docs: 4 }
  },
  chaos: {
    chaos: 94,
    connectors: { email: 47, calendar: 11, tasks: 16, messages: 12, docs: 7 }
  },
  managerNarration: {
    calm: "The office is quiet. Start Monday when the room is ready.",
    chaos:
      "This is not 47 emails. This is 3 situations: a client waiting on a decision, a calendar collision before lunch, and a document blocking the 2 PM meeting.",
    complete:
      "The day has shape again. The urgent queue is clear, the calendar is breathable, and the office can open the windows."
  },
  situations: [
    {
      id: "client-reply",
      station: "mailroom",
      icon: "mail",
      title: "Client Reply At Risk",
      severity: "Urgent",
      metric: "32 unread emails need triage.",
      why: "A client has asked twice for the pricing decision that is buried under the overnight inbox.",
      action: "Group the related emails, draft a short decision reply, and archive the noisy confirmations.",
      draft:
        "Draft: Thanks for the push. We are approving Option B with the revised launch date. I will send the final deck after the 2 PM review."
    },
    {
      id: "calendar-collision",
      station: "calendar",
      icon: "calendar",
      title: "Back-to-Back Meetings",
      severity: "Medium",
      metric: "6 meetings overlap before lunch.",
      why: "The design sync, vendor check-in, and prep block are trying to occupy the same hour.",
      action: "Protect the prep block, move the vendor check-in to 3:30 PM, and decline the duplicate status meeting.",
      draft:
        "Proposal: Keep Design Sync at 10:00, shift Vendor Check-in to 3:30, and replace Status Review with the project note."
    },
    {
      id: "project-update",
      station: "filing",
      icon: "doc",
      title: "Decision Blocked",
      severity: "Low",
      metric: "Q2 deck is waiting for review.",
      why: "The 2 PM meeting needs one slide from the Q2 deck and one task owner from the launch checklist.",
      action: "Summarize the stale doc, pull the required slide, and attach the owner list to the meeting note.",
      draft:
        "Summary: Q2 risk is timeline compression, not budget. Owner list: Maya on launch copy, Luis on analytics, Chen on support macros."
    }
  ]
};

let THREE;

try {
  THREE = await import(THREE_URL);
} catch (error) {
  refs.boot.innerHTML =
    "<strong>Three.js could not load.</strong><span>Check the browser connection or vendor Three.js locally.</span>";
  throw error;
}

const scenario = await loadScenario();

const connectorRows = [
  { key: "email", label: "Email", icon: "E" },
  { key: "calendar", label: "Calendar", icon: "C" },
  { key: "tasks", label: "Tasks", icon: "T" },
  { key: "messages", label: "Messages", icon: "M" },
  { key: "docs", label: "Docs", icon: "D" }
];

const state = {
  started: false,
  mode: "calm",
  currentChaos: scenario.calm.chaos,
  targetChaos: scenario.calm.chaos,
  baseChaosTarget: scenario.calm.chaos,
  noise: 0,
  chaosStartedAt: 0,
  winStartedAt: 0,
  activeSituationId: null,
  miniStep: 0,
  nearSituationId: null,
  resolved: new Set(),
  input: new Set(),
  touch: new Set(),
  lastConnectorState: "calm",
  shake: 0,
  copyLockedUntil: 0,
  cameraMode: "iso",
  yaw: Math.PI,
  pitch: -0.05,
  pointerLocked: false
};

const scene = new THREE.Scene();
scene.background = new THREE.Color("#171118");
scene.fog = new THREE.Fog("#171118", 14, 25);

const renderer = new THREE.WebGLRenderer({
  canvas: refs.canvas,
  antialias: false,
  alpha: false,
  powerPreference: "high-performance"
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.setClearColor("#171118");

const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 100);
camera.position.set(8.7, 7.3, 8.8);
camera.lookAt(0, 0.8, 0);

const fpsCamera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
let activeCamera = camera;

const obstacles = [];

const clock = new THREE.Clock();
const world = new THREE.Group();
const dynamicRoot = new THREE.Group();
const roomParts = {};
const chaosItems = [];
const stationMarkers = [];
const celebrationItems = [];
let playerRoot;
let ambientLight;
let sunLight;
let rimLight;

const warmColor = new THREE.Color("#ffe0a3");
const coolColor = new THREE.Color("#8fb1ff");
const calmFog = new THREE.Color("#171118");
const chaosFog = new THREE.Color("#23192f");
const orbitVector = new THREE.Vector3();

const materials = createMaterials();
const iconTextures = createIconTextures();

const stations = {
  mailroom: {
    label: "Mailroom",
    position: new THREE.Vector3(5.75, 0, -3.5),
    cleanTarget: new THREE.Vector3(5.8, 1.2, -4.8),
    color: "#ef6f58"
  },
  calendar: {
    label: "Calendar Wall",
    position: new THREE.Vector3(-1.5, 0, -4.35),
    cleanTarget: new THREE.Vector3(-1.3, 1.8, -5.55),
    color: "#77b9ee"
  },
  filing: {
    label: "Filing Cabinet",
    position: new THREE.Vector3(7.05, 0, -1.55),
    cleanTarget: new THREE.Vector3(7.25, 1.4, -1.95),
    color: "#a6e186"
  }
};

const actionPlans = {
  "client-reply": {
    objective: "Triage mailroom",
    cue: "Walk to the mailroom pile and press E.",
    button: "Sort Mail",
    steps: [
      { label: "Sort envelopes", detail: "Action tray first: separate client decisions from FYI noise." },
      { label: "Draft reply", detail: "GPT-5.5 drafts the client decision response from the grouped thread." },
      { label: "Archive noise", detail: "Confirmations and duplicate pings are swept back into the mailroom." }
    ]
  },
  "calendar-collision": {
    objective: "Fix calendar doors",
    cue: "Walk to the calendar wall and press E.",
    button: "Slot Doors",
    steps: [
      { label: "Find overlaps", detail: "The overlapping doors mark meetings trying to occupy the same hour." },
      { label: "Protect focus", detail: "The prep block stays fixed before the 2 PM review." },
      { label: "Reschedule", detail: "Vendor check-in moves later and the duplicate status meeting closes." }
    ]
  },
  "project-update": {
    objective: "Rebuild context",
    cue: "Walk to the filing cabinet and press E.",
    button: "Collect Pages",
    steps: [
      { label: "Collect pages", detail: "Loose deck pages and task cubes are pulled into one context bundle." },
      { label: "Summarize doc", detail: "GPT-5.5 extracts the 2 PM decision from the Q2 deck." },
      { label: "Attach owners", detail: "The owner list is attached to the meeting note and the floor clears." }
    ]
  }
};

scene.add(world);
world.add(dynamicRoot);
buildLighting();
buildOffice();
registerObstacles();
buildPlayer();
buildChaosObjects();
buildCelebrationObjects();
renderConnectors(scenario.calm.connectors);
renderSituations();
resize();
bindEvents();
refs.boot.classList.add("hide");

requestAnimationFrame(tick);

async function loadScenario() {
  try {
    const response = await fetch("./data/monday.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Scenario request failed: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    return fallbackScenario;
  }
}

function setCameraMode(mode) {
  if (state.cameraMode === mode) return;
  state.cameraMode = mode;
  if (mode === "fps") {
    state.yaw = playerRoot.rotation.y;
    state.pitch = -0.05;
    activeCamera = fpsCamera;
    playerRoot.visible = false;
  } else {
    activeCamera = camera;
    playerRoot.visible = true;
    if (document.pointerLockElement === refs.canvas) {
      document.exitPointerLock();
    }
  }
  document.body.dataset.view = mode;
  if (refs.viewHintCopy) {
    refs.viewHintCopy.textContent = mode === "fps" ? "Isometric" : "First-person";
  }
}

function bindEvents() {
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

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const renderScale = width < 720 ? 0.64 : 0.52;
  renderer.setSize(Math.max(320, Math.floor(width * renderScale)), Math.max(220, Math.floor(height * renderScale)), false);
  refs.canvas.style.width = `${width}px`;
  refs.canvas.style.height = `${height}px`;

  const aspect = width / height;
  const frustum = width < 720 ? 10.4 : 12.1;
  camera.left = (-frustum * aspect) / 2;
  camera.right = (frustum * aspect) / 2;
  camera.top = frustum / 2;
  camera.bottom = -frustum / 2;
  camera.updateProjectionMatrix();

  fpsCamera.aspect = aspect;
  fpsCamera.updateProjectionMatrix();
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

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

  renderer.render(scene, activeCamera);
  requestAnimationFrame(tick);
}

function buildLighting() {
  ambientLight = new THREE.HemisphereLight("#fff4cb", "#4c3026", 1.58);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight("#ffe0a3", 1.92);
  sunLight.position.set(-6, 8, 5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 25;
  sunLight.shadow.camera.left = -10;
  sunLight.shadow.camera.right = 10;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  scene.add(sunLight);

  rimLight = new THREE.PointLight("#75e8ff", 0.8, 12);
  rimLight.position.set(4, 3, 1.4);
  scene.add(rimLight);
}

function registerObstacles() {
  const pad = 0.18;
  const add = (cx, cz, sx, sz) => {
    obstacles.push({
      minX: cx - sx / 2 - pad,
      maxX: cx + sx / 2 + pad,
      minZ: cz - sz / 2 - pad,
      maxZ: cz + sz / 2 + pad
    });
  };
  add(3.25, 1.225, 3.85, 1.55);   // desk + front panel
  add(7.49, -2.08, 1.36, 0.72);   // filing cabinet stacks
  add(-5.15, 1.16, 2.45, 0.86);   // sofa + arms
  add(-3.55, 2.45, 1.35, 0.92);   // coffee table
  add(-6.0, 3.74, 3.9, 1.05);     // sorting cart
  add(-6.95, -0.18, 0.52, 0.52);  // floor plant pot
}

function collidesAt(x, z, radius) {
  for (const o of obstacles) {
    if (x + radius > o.minX && x - radius < o.maxX && z + radius > o.minZ && z - radius < o.maxZ) {
      return true;
    }
  }
  return false;
}

function buildOffice() {
  cube("floor", [18, 0.24, 12], [0, -0.12, 0], materials.floor);

  for (let i = 0; i < 19; i += 1) {
    const z = -5.4 + i * 0.6;
    const mat = i % 2 === 0 ? materials.floorLine : materials.floorLineDark;
    cube("floor-plank", [17.6, 0.025, 0.035], [0, 0.01, z], mat, world, false);
  }

  roomParts.backWall = cube("back-wall", [18.2, 4.5, 0.3], [0, 2.14, -6.05], materials.wall);
  roomParts.leftWall = cube("left-wall", [0.3, 4.5, 12.2], [-9.05, 2.14, 0], materials.wallDark);
  cube("ceiling-trim", [18.2, 0.18, 0.28], [0, 4.26, -5.78], materials.trim);
  cube("left-baseboard", [0.36, 0.2, 12.2], [-8.88, 0.22, 0], materials.trim);
  cube("back-baseboard", [18.2, 0.2, 0.34], [0, 0.22, -5.84], materials.trim);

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
  const frameX = -8.84;
  cube("window-glass", [0.08, 2.55, 3.95], [frameX, 2.54, -1.98], materials.window);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -3.27], materials.trim);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -2.0], materials.trim);
  cube("window-frame-v", [0.12, 2.72, 0.07], [frameX + 0.01, 2.54, -0.72], materials.trim);
  cube("window-frame-h", [0.12, 0.07, 3.95], [frameX + 0.01, 3.45, -1.98], materials.trim);
  cube("window-frame-h", [0.12, 0.07, 3.95], [frameX + 0.01, 1.66, -1.98], materials.trim);

  for (let i = 0; i < 9; i += 1) {
    const y = 3.64 - i * 0.22;
    const blind = cube("window-blind", [0.1, 0.04, 3.85], [frameX + 0.04, y, -1.98], materials.blind, world, false);
    blind.userData.baseY = y;
    roomParts.blinds ??= [];
    roomParts.blinds.push(blind);
  }

  for (let i = 0; i < 9; i += 1) {
    const h = 0.45 + randomRange(i, 0, 1.2);
    const z = -3.45 + i * 0.42;
    cube("city-block", [0.08, h, 0.28], [-9.25, 0.72 + h * 0.5, z], i % 2 ? materials.cityA : materials.cityB, world, false);
  }
}

function buildCalendarWall() {
  const days = ["MON", "TUE", "WED", "THU", "FRI"];
  roomParts.calendarCards = [];
  for (let i = 0; i < days.length; i += 1) {
    const x = -3.55 + i * 1.48;
    cube("calendar-panel", [1.28, 2.45, 0.12], [x, 2.15, -5.74], materials.calendarPanel);
    const label = createTextSprite(days[i], { width: 96, height: 28, color: "#fff1c8", background: "rgba(0,0,0,0)" });
    label.position.set(x, 3.36, -5.63);
    label.scale.set(0.78, 0.23, 1);
    world.add(label);

    for (let j = 0; j < 3; j += 1) {
      const card = cube(
        "calendar-note",
        [0.46 + randomRange(i * 8 + j, 0, 0.22), 0.05, 0.32],
        [x + randomRange(i * 13 + j, -0.33, 0.33), 1.42 + j * 0.48, -5.62],
        j === 1 ? materials.noteOrange : materials.notePaper,
        world,
        false
      );
      card.rotation.z = randomRange(i * 4 + j, -0.02, 0.02);
      roomParts.calendarCards.push(card);
    }
  }
}

function buildMailroom() {
  cube("mailroom-shelf", [3.0, 2.35, 0.34], [5.9, 2.02, -5.42], materials.shelf);
  cube("mailroom-shelf-top", [3.18, 0.18, 0.52], [5.9, 3.25, -5.2], materials.trim);
  const label = createTextSprite("MAILROOM", { width: 150, height: 30, color: "#f8bb54", background: "rgba(0,0,0,0)" });
  label.position.set(5.9, 3.58, -5.56);
  label.scale.set(1.15, 0.24, 1);
  world.add(label);

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const x = 4.82 + col * 0.72;
      const y = 1.35 + row * 0.56;
      cube("mail-cubby", [0.58, 0.08, 0.4], [x, y, -5.02], materials.trim, world, false);
      const envelope = createIconSprite("mail", 0.34 + randomRange(row * 7 + col, 0, 0.1));
      envelope.position.set(x, y + 0.17, -4.82);
      world.add(envelope);
    }
  }
}

function buildDesk() {
  cube("desk-top", [3.75, 0.32, 1.22], [3.25, 0.9, 1.15], materials.desk);
  cube("desk-front", [3.85, 0.62, 0.25], [3.25, 0.45, 1.78], materials.deskDark);
  cube("desk-leg", [0.22, 0.82, 0.2], [1.55, 0.45, 0.62], materials.deskDark);
  cube("desk-leg", [0.22, 0.82, 0.2], [4.95, 0.45, 0.62], materials.deskDark);
  cube("desk-mug", [0.28, 0.34, 0.28], [4.72, 1.19, 1.18], materials.mug);
  cube("desk-plant-pot", [0.34, 0.3, 0.34], [2.02, 1.18, 0.92], materials.pot);
  buildPlantLeaves(2.02, 1.43, 0.92, 0.42);

  cube("monitor-back", [1.35, 0.9, 0.18], [3.18, 1.44, 0.72], materials.monitorCase);
  cube("monitor-screen", [1.05, 0.58, 0.08], [3.18, 1.45, 0.83], materials.monitorScreen);
  roomParts.managerFaces = {};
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
    roomParts.managerFaces[key] = face;
    world.add(face);
  });
  const label = createTextSprite("OFFICE MANAGER", { width: 180, height: 26, color: "#f8dfb9", background: "rgba(0,0,0,0)" });
  label.position.set(3.18, 1.96, 0.87);
  label.scale.set(1.05, 0.18, 1);
  world.add(label);
}

function buildFilingCabinets() {
  for (let stack = 0; stack < 2; stack += 1) {
    const x = 7.1 + stack * 0.78;
    cube("filing-cabinet", [0.58, 2.35, 0.72], [x, 1.28, -2.08], materials.cabinet);
    for (let drawer = 0; drawer < 4; drawer += 1) {
      cube("filing-drawer", [0.48, 0.08, 0.12], [x, 0.55 + drawer * 0.5, -1.68], materials.cabinetFace, world, false);
      cube("filing-handle", [0.22, 0.05, 0.05], [x, 0.55 + drawer * 0.5, -1.61], materials.paperDark, world, false);
    }
  }
}

function buildLounge() {
  cube("rug", [3.1, 0.04, 2.0], [-3.6, 0.03, 1.75], materials.rug, world, false);
  cube("sofa-base", [2.05, 0.55, 0.78], [-5.15, 0.48, 1.15], materials.sofa);
  cube("sofa-back", [2.12, 0.95, 0.28], [-5.15, 0.86, 0.75], materials.sofaDark);
  cube("sofa-arm", [0.25, 0.72, 0.86], [-6.25, 0.64, 1.16], materials.sofaDark);
  cube("sofa-arm", [0.25, 0.72, 0.86], [-4.05, 0.64, 1.16], materials.sofaDark);
  cube("coffee-table-top", [1.35, 0.16, 0.92], [-3.55, 0.38, 2.45], materials.desk);
  cube("coffee-table-leg", [0.12, 0.34, 0.12], [-4.08, 0.18, 2.12], materials.deskDark);
  cube("coffee-table-leg", [0.12, 0.34, 0.12], [-3.02, 0.18, 2.78], materials.deskDark);
  cube("book-stack", [0.58, 0.09, 0.42], [-3.38, 0.52, 2.28], materials.notePaper);
  cube("book-stack", [0.52, 0.08, 0.36], [-3.36, 0.62, 2.26], materials.noteBlue);
  cube("coffee-mug", [0.24, 0.26, 0.24], [-4.08, 0.54, 2.66], materials.mug);
}

function buildSortingCart() {
  cube("cart-base", [3.9, 0.12, 1.05], [-6.0, 0.54, 3.74], materials.cart);
  cube("cart-leg", [0.12, 0.82, 0.12], [-7.76, 0.22, 3.36], materials.cart);
  cube("cart-leg", [0.12, 0.82, 0.12], [-4.24, 0.22, 4.1], materials.cart);
  const labels = ["ACTION", "DELEGATE", "SOMEDAY", "TRASH"];
  for (let i = 0; i < 4; i += 1) {
    const x = -7.3 + i * 0.86;
    cube("mail-tray", [0.72, 0.28, 0.82], [x, 0.8, 3.72], i === 0 ? materials.trayHot : materials.tray, world, false);
    const trayLabel = createTextSprite(labels[i], { width: 110, height: 26, color: "#2a190f", background: "rgba(248,187,84,0.74)" });
    trayLabel.position.set(x, 1.02, 4.15);
    trayLabel.scale.set(0.58, 0.16, 1);
    world.add(trayLabel);
  }
}

function buildDecor() {
  cube("clock-face", [0.08, 0.75, 0.75], [7.5, 3.35, -5.6], materials.clock);
  cube("clock-hand", [0.09, 0.05, 0.28], [7.46, 3.38, -5.54], materials.shadow, world, false);
  cube("clock-hand", [0.09, 0.04, 0.2], [7.47, 3.47, -5.54], materials.shadow, world, false).rotation.x = 0.55;

  cube("frame", [0.08, 0.9, 1.15], [8.0, 2.45, -3.85], materials.frame);
  cube("frame-art", [0.09, 0.62, 0.86], [7.95, 2.45, -3.85], materials.noteBlue, world, false);

  cube("plant-pot-big", [0.52, 0.46, 0.52], [-6.95, 0.25, -0.18], materials.pot);
  buildPlantLeaves(-6.95, 0.64, -0.18, 0.82);
  cube("plant-pot-tall", [0.54, 0.46, 0.54], [-2.05, 0.25, -4.25], materials.pot);
  buildPlantLeaves(-2.05, 0.78, -4.25, 1.2);

  cube("lamp-stand", [0.08, 0.95, 0.08], [-5.95, 1.01, -0.52], materials.lampStand);
  cube("lamp-shade", [0.62, 0.45, 0.62], [-5.95, 1.72, -0.52], materials.lampShade);
}

function buildPlantLeaves(x, y, z, scale) {
  for (let i = 0; i < 7; i += 1) {
    const leaf = cube("plant-leaf", [0.1 * scale, 0.38 * scale, 0.18 * scale], [x, y, z], materials.leaf, world, false);
    leaf.rotation.y = i * 0.9;
    leaf.rotation.z = randomRange(i, -0.6, 0.6);
    leaf.position.x += Math.cos(i * 0.9) * 0.17 * scale;
    leaf.position.z += Math.sin(i * 0.9) * 0.17 * scale;
    leaf.position.y += randomRange(i + 20, 0, 0.16) * scale;
  }
}

function buildStationMarkers() {
  Object.entries(stations).forEach(([key, station]) => {
    const marker = cube(
      `${key}-marker`,
      [1.55, 0.035, 1.55],
      [station.position.x, 0.025, station.position.z],
      materials.marker.clone(),
      world,
      false
    );
    marker.userData.station = key;
    marker.userData.baseY = marker.position.y;
    stationMarkers.push(marker);
  });
}

function buildPlayer() {
  playerRoot = new THREE.Group();
  playerRoot.position.set(-0.5, 0, 3.45);
  playerRoot.rotation.y = Math.PI;
  world.add(playerRoot);

  cube("player-shadow", [0.86, 0.04, 0.58], [0, 0.02, 0], materials.playerShadow, playerRoot, false);
  cube("player-left-leg", [0.22, 0.46, 0.24], [-0.16, 0.28, 0], materials.playerPants, playerRoot);
  cube("player-right-leg", [0.22, 0.46, 0.24], [0.16, 0.28, 0], materials.playerPants, playerRoot);
  cube("player-shirt", [0.64, 0.72, 0.34], [0, 0.84, 0], materials.playerShirt, playerRoot);
  cube("player-head", [0.52, 0.48, 0.48], [0, 1.48, 0], materials.playerSkin, playerRoot);
  cube("player-hair", [0.56, 0.22, 0.5], [0, 1.76, -0.03], materials.playerHair, playerRoot);
}

function buildChaosObjects() {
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
    const cubeItem = cube("task-cube", [0.33, 0.33, 0.33], [2.3, 1.35, 0.8], i % 2 ? materials.taskCube : materials.taskCubeBlue, dynamicRoot);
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

function buildCelebrationObjects() {
  const celebrationMaterials = [materials.gold, materials.taskCube, materials.noteBlue, materials.noteOrange];
  for (let i = 0; i < 32; i += 1) {
    const object = cube(
      "win-confetti",
      [0.08 + randomRange(i, 0, 0.1), 0.08, 0.08 + randomRange(i + 2, 0, 0.08)],
      [3.18, 1.8, 0.95],
      celebrationMaterials[i % celebrationMaterials.length],
      dynamicRoot,
      false
    );
    object.visible = false;
    celebrationItems.push({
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
  item.seed = chaosItems.length * 17.31 + 4.2;
  dynamicRoot.add(item.object);
  if (item.trail) {
    item.trail.visible = false;
    dynamicRoot.add(item.trail);
  }
  chaosItems.push(item);
}

function createCalendarDoor(index) {
  const group = new THREE.Group();
  cube("door-panel", [0.64, 1.28, 0.12], [0, 0, 0], index % 2 ? materials.doorBlue : materials.doorOrange, group);
  cube("door-top", [0.72, 0.1, 0.16], [0, 0.66, 0.02], materials.trim, group, false);
  cube("door-side", [0.08, 1.36, 0.16], [-0.36, 0, 0.02], materials.trim, group, false);
  cube("door-side", [0.08, 1.36, 0.16], [0.36, 0, 0.02], materials.trim, group, false);
  cube("door-knob", [0.08, 0.08, 0.08], [0.22, -0.05, 0.1], materials.gold, group, false);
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

function startMonday() {
  if (state.started) {
    return;
  }
  state.started = true;
  state.mode = "chaos";
  state.chaosStartedAt = clock.getElapsedTime();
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

function handleAction() {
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

function openSituation(id) {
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
  state.copyLockedUntil = clock.getElapsedTime() + 2.4;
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

function closeManagerModal() {
  refs.managerModal.hidden = true;
  state.activeSituationId = null;
  state.miniStep = 0;
}

function advanceSituationAction() {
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
    state.copyLockedUntil = clock.getElapsedTime() + 1.7;
    refs.managerCopy.textContent = plan.steps[state.miniStep].detail;
    renderMiniActions(situation);
    pulseRoom();
    audio.blip("step");
    return;
  }
  resolveSituation(situation.id);
}

function renderMiniActions(situation) {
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

function resolveSituation(id) {
  const situation = findSituation(id);
  if (!situation || state.resolved.has(id)) {
    return;
  }
  state.resolved.add(id);
  const now = clock.getElapsedTime();
  const station = stations[situation.station];

  chaosItems.forEach((item, index) => {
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
    state.winStartedAt = clock.getElapsedTime();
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
    state.copyLockedUntil = clock.getElapsedTime() + 2.6;
    refs.managerCopy.textContent = `${remaining} situation${remaining === 1 ? "" : "s"} left. The office is getting breathable.`;
    refs.startButtonText.textContent = "Next Situation";
  }
}

function updateConnectorState() {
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

  if (moving) {
    let moveX;
    let moveZ;
    if (state.cameraMode === "fps") {
      // Camera-relative movement: forward = (sin(yaw), cos(yaw)) in xz, "right" rotated -90°.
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
    const proposedX = THREE.MathUtils.clamp(playerRoot.position.x + moveX * speed * dt, -7.75, 7.65);
    if (!collidesAt(proposedX, playerRoot.position.z, radius)) {
      playerRoot.position.x = proposedX;
    }
    const proposedZ = THREE.MathUtils.clamp(playerRoot.position.z + moveZ * speed * dt, -4.7, 4.75);
    if (!collidesAt(playerRoot.position.x, proposedZ, radius)) {
      playerRoot.position.z = proposedZ;
    }

    if (state.cameraMode === "fps") {
      playerRoot.rotation.y = state.yaw;
    } else {
      playerRoot.rotation.y = Math.atan2(moveX, moveZ);
    }
    playerRoot.position.y = Math.sin(elapsed * 13) * 0.035;
  } else {
    playerRoot.position.y = THREE.MathUtils.damp(playerRoot.position.y, 0, 10, dt);
    if (state.cameraMode === "fps") {
      playerRoot.rotation.y = state.yaw;
    }
  }

  if (state.cameraMode === "fps") {
    updateFpsCamera();
  } else {
    updateIsoCamera(dt, elapsed);
  }
}

function updateIsoCamera(dt, elapsed) {
  const target = new THREE.Vector3(playerRoot.position.x * 0.1, 0.85, playerRoot.position.z * 0.07);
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
  const eyeX = playerRoot.position.x;
  const eyeY = 1.55;
  const eyeZ = playerRoot.position.z;
  fpsCamera.position.set(eyeX, eyeY, eyeZ);
  const cp = Math.cos(state.pitch);
  const lookX = eyeX + Math.sin(state.yaw) * cp;
  const lookY = eyeY + Math.sin(state.pitch);
  const lookZ = eyeZ + Math.cos(state.yaw) * cp;
  fpsCamera.lookAt(lookX, lookY, lookZ);
}

function updateChaosObjects(elapsed) {
  const sinceStart = state.started ? elapsed - state.chaosStartedAt : -10;

  chaosItems.forEach((item) => {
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
        orbitVector.set(
          item.orbitCenter.x + Math.cos(angle) * randomRange(item.seed, 1.2, 2.4),
          item.orbitCenter.y + Math.sin(angle * 1.6) * 0.36,
          item.orbitCenter.z + Math.sin(angle) * randomRange(item.seed + 2, 0.65, 1.35)
        );
        object.position.lerp(orbitVector, orbit * 0.68);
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
  celebrationItems.forEach((item, index) => {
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

  ambientLight.intensity = THREE.MathUtils.lerp(1.58, 0.66, chaos);
  sunLight.intensity = THREE.MathUtils.lerp(1.92, 0.88, chaos) + pulse;
  sunLight.color.copy(warmColor).lerp(coolColor, chaos);
  rimLight.intensity = THREE.MathUtils.lerp(0.65, 2.2, chaos);
  scene.fog.color.copy(calmFog).lerp(chaosFog, chaos);

  if (roomParts.backWall) roomParts.backWall.position.z = THREE.MathUtils.lerp(-6.05, -5.7, chaos);
  if (roomParts.leftWall) roomParts.leftWall.position.x = THREE.MathUtils.lerp(-9.05, -8.8, chaos);

  if (roomParts.blinds) {
    roomParts.blinds.forEach((blind, index) => {
      const stagger = chaos * 0.42 * (1 + index * 0.08);
      blind.position.y = blind.userData.baseY - stagger;
      blind.rotation.x = chaos * 0.28;
    });
  }

  stationMarkers.forEach((marker) => {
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

  Object.entries(roomParts.managerFaces ?? {}).forEach(([faceKey, face]) => {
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
    const distance = playerRoot.position.distanceTo(station.position);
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

function updateHUD() {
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

function pulseRoom() {
  refs.roomFlash.classList.remove("show");
  void refs.roomFlash.offsetWidth;
  refs.roomFlash.classList.add("show");
  window.setTimeout(() => {
    refs.roomFlash.classList.remove("show");
  }, 240);
}

function renderConnectors(counts) {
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

function renderSituations() {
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

function findSituation(id) {
  return scenario.situations.find((situation) => situation.id === id);
}

function getNextUnresolvedSituation() {
  return scenario.situations.find((situation) => !state.resolved.has(situation.id));
}

function getUnresolvedByStation(station) {
  return scenario.situations.find((situation) => situation.station === station && !state.resolved.has(situation.id));
}

function getIconGlyph(icon) {
  if (icon === "calendar") return "C";
  if (icon === "doc") return "D";
  return "E";
}

function createMaterials() {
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

function createIconTextures() {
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

function createIconSprite(kind, scale = 0.5) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: iconTextures[kind],
      transparent: true,
      depthWrite: false
    })
  );
  sprite.scale.set(scale, scale, scale);
  return sprite;
}

function createTextSprite(text, options = {}) {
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

function cube(name, size, position, material, parent = world, shadows = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  parent.add(mesh);
  return mesh;
}

function smoothstep(edge0, edge1, value) {
  const x = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

function randomRange(seed, min, max) {
  const x = Math.sin(seed * 999.91) * 43758.5453;
  const n = x - Math.floor(x);
  return min + (max - min) * n;
}

const audio = {
  context: null,
  hum: null,
  gain: null,
  start() {
    if (this.context) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.gain = this.context.createGain();
    this.gain.gain.value = 0.0001;
    this.hum = this.context.createOscillator();
    this.hum.type = "triangle";
    this.hum.frequency.value = 74;
    this.hum.connect(this.gain);
    this.gain.connect(this.context.destination);
    this.hum.start();
  },
  update(chaos) {
    if (!this.context || !this.gain || !this.hum) return;
    this.gain.gain.setTargetAtTime(0.008 + chaos * 0.028, this.context.currentTime, 0.08);
    this.hum.frequency.setTargetAtTime(74 + chaos * 42, this.context.currentTime, 0.08);
  },
  blip(type) {
    if (!this.context) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    osc.type = "square";
    const frequencies = {
      start: 180,
      step: 260,
      resolve: 420,
      win: 620
    };
    osc.frequency.value = frequencies[type] ?? 220;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(type === "win" ? 0.11 : 0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (type === "win" ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + (type === "win" ? 0.34 : 0.18));
  }
};
