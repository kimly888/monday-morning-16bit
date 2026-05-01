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
