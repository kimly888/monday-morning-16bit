import { THREE } from "./engine.js";

export const connectorRows = [
  { key: "email", label: "Email", icon: "E" },
  { key: "calendar", label: "Calendar", icon: "C" },
  { key: "tasks", label: "Tasks", icon: "T" },
  { key: "messages", label: "Messages", icon: "M" },
  { key: "docs", label: "Docs", icon: "D" }
];

export const stations = {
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

export const actionPlans = {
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
