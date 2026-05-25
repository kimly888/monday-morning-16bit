export const refs = {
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
  gameOverBanner: document.querySelector("#gameOverBanner"),
  gameOverStats: document.querySelector("#gameOverStats"),
  runScore: document.querySelector("#runScore"),
  viewHintCopy: document.querySelector("#viewHintCopy")
};

async function loadScenario() {
  const response = await fetch("./data/monday.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Scenario request failed: ${response.status}`);
  }
  return response.json();
}

export const scenario = await loadScenario();

export const state = {
  started: false,
  mode: "calm",
  currentChaos: scenario.calm.chaos,
  targetChaos: scenario.calm.chaos,
  baseChaosTarget: scenario.calm.chaos,
  noise: 0,
  chaosStartedAt: 0,
  runStartedAt: 0,
  nextSpawnAt: 0,
  runOver: false,
  runScore: 0,
  expiryNarrationFired: false,
  criticalNarrationFired: false,
  situations: [],
  activeSituationId: null,
  miniStep: 0,
  nearSituationId: null,
  spawnCounter: 0,
  variantCounter: 0,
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
