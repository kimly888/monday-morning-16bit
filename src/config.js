import { THREE } from "./engine.js";
import { scenario } from "./state.js";

export const connectorRows = [
  { key: "email", label: "Email", icon: "E" },
  { key: "calendar", label: "Calendar", icon: "C" },
  { key: "tasks", label: "Tasks", icon: "T" },
  { key: "messages", label: "Messages", icon: "M" },
  { key: "docs", label: "Docs", icon: "D" }
];

export const stations = Object.fromEntries(
  scenario.stations.map((s) => [
    s.key,
    {
      label: s.label,
      position: new THREE.Vector3(...s.position),
      cleanTarget: new THREE.Vector3(...s.cleanTarget),
      color: s.color
    }
  ])
);

export const stationChaosKinds = {
  mailroom: {
    spawnCenter: [5.4, 2.1, -5.05],
    spread: [0.9, 0.6, 0.4],
    kinds: [
      { kind: "mail", weight: 0.7 },
      { kind: "ping", weight: 0.3 }
    ],
    pingCenter: [3.55, 2.1, 0.6]
  },
  calendar: {
    spawnCenter: [-1.5, 1.7, -5.6],
    spread: [2.2, 0.7, 0.2],
    kinds: [{ kind: "door", weight: 1.0 }]
  },
  filing: {
    spawnCenter: [7.3, 1.5, -1.55],
    spread: [0.4, 0.6, 0.6],
    kinds: [
      { kind: "doc", weight: 0.55 },
      { kind: "task", weight: 0.45 }
    ]
  }
};
