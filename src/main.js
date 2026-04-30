import { refs, scenario } from "./state.js";
import "./engine.js";
import {
  buildLighting,
  buildOffice,
  registerObstacles,
  buildPlayer,
  buildChaosObjects,
  buildCelebrationObjects
} from "./world.js";
import { bindEvents, resize, renderConnectors, renderSituations } from "./hud.js";
import { tick } from "./loop.js";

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
