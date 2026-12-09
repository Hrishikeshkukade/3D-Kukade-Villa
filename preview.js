import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { M, themeMats, applyTheme, lampMat } from './mats.js';
import { THEMES } from './layout.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
app.appendChild(renderer.domElement);

const labels = new CSS2DRenderer({ element: document.getElementById('labels') });
labels.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d4cc');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
scene.add(new THREE.HemisphereLight('#f4f0ea', '#8a7a66', 0.85));
const sun = new THREE.DirectionalLight('#fff6ea', 2.2);
sun.position.set(4, 10, 6);
sun.castShadow = true;
scene.add(sun);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const sphere = new THREE.SphereGeometry(0.62, 64, 40);
const root = new THREE.Group();
scene.add(root);

function tag(text, heading) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = heading
    ? 'font: 600 13px Inter, system-ui, sans-serif; letter-spacing: .04em; text-transform: uppercase; color: #6d675f;'
    : 'font: 500 12px Inter, system-ui, sans-serif; color: #1f1d1a; background: rgba(252,250,246,.92); padding: 2px 8px; border-radius: 999px; white-space: nowrap;';
  return new CSS2DObject(el);
}

function addSphere(material, name, x, y) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(x, y, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const caption = tag(name, false);
  caption.position.set(0, -0.92, 0);
  mesh.add(caption);
  root.add(mesh);
}

const COLS = 8;
const STEP = 1.85;

function place(items, y) {
  items.forEach(([name, material], i) => {
    addSphere(material, name, (i % COLS) * STEP, y - Math.floor(i / COLS) * STEP);
  });
  return y - Math.ceil(items.length / COLS) * STEP;
}

const shared = [];
for (const [name, factory] of Object.entries(M)) {
  if (name === 'carPaint') {
    for (const color of ['#d8d8d8', '#1d2a3a', '#7a1f1f']) shared.push([`carPaint ${color}`, factory(color)]);
  } else shared.push([name, factory()]);
}
shared.push(['lamp', lampMat()]);

const sections = [{ title: 'Library', items: shared }];
for (const theme of Object.values(THEMES)) {
  applyTheme(theme);
  sections.push({
    title: theme.name,
    items: Object.entries(themeMats).map(([name, material]) => [name, material.clone()]),
  });
}

let y = 0;
for (const section of sections) {
  const heading = tag(section.title, true);
  heading.position.set(-0.2, y + 0.35, 0);
  root.add(heading);
  y = place(section.items, y);
  y -= 0.85;
}

const box = new THREE.Box3().setFromObject(root);
const center = box.getCenter(new THREE.Vector3());
const size = box.getSize(new THREE.Vector3());
const look = new THREE.Vector3(center.x, box.max.y - size.y * 0.18, 0);
camera.position.set(look.x, look.y, size.x * 0.92);
controls.target.copy(look);
controls.update();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  labels.render(scene, camera);
});
