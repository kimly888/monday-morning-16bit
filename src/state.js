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

export const scenario = await loadScenario();

export const state = {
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
