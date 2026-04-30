import { refs } from "./state.js";
import { createMaterials, createIconTextures } from "./assets.js";

const THREE_URL = "../vendor/three.module.js";

let _THREE;
try {
  _THREE = await import(THREE_URL);
} catch (error) {
  refs.boot.innerHTML =
    "<strong>Three.js could not load.</strong><span>Check the browser connection or vendor Three.js locally.</span>";
  throw error;
}

export const THREE = _THREE;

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

export const view = {
  scene,
  renderer,
  camera,
  fpsCamera,
  activeCamera: camera,
  clock: new THREE.Clock(),
  world: new THREE.Group(),
  dynamicRoot: new THREE.Group(),
  roomParts: {},
  chaosItems: [],
  stationMarkers: [],
  celebrationItems: [],
  obstacles: [],
  player: null,
  ambientLight: null,
  sunLight: null,
  rimLight: null,
  warmColor: new THREE.Color("#ffe0a3"),
  coolColor: new THREE.Color("#8fb1ff"),
  calmFog: new THREE.Color("#171118"),
  chaosFog: new THREE.Color("#23192f"),
  orbitVector: new THREE.Vector3(),
  materials: null,
  iconTextures: null
};

view.scene.add(view.world);
view.world.add(view.dynamicRoot);

view.materials = createMaterials();
view.iconTextures = createIconTextures();
