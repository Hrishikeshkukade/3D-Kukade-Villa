import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as L from './layout.js';
import { MeshBVH } from 'three-mesh-bvh';
import { applyTheme, M } from './mats.js';
import { buildHouse, groundHeight, roomAt, mergeByMaterial } from './house.js';
import { attachExtras } from './extras.js';
import { buildSite, colliders as streetColliders } from './site.js';
import { nightWindowGlow } from './glow.js';
import { startAmbience, setAmbienceVolume } from './audio.js';
import { TOUR_SCRIPT } from './tour-script.js';
import { formatLabel } from './measure.js';
import { sunTint } from './seasons.js';
import { dressShrubs } from './realism.js';
import { sunPosition } from './daylight.js';
import { loadNav, saveNav } from './nav-settings.js';
import { createElevator } from './elevator.js';
import { createFamily } from './family.js';
import { createDoors } from './doors.js';
import { createInteriors } from './interiors.js';
import { createLights, LIGHT_COLORS } from './lights.js';
import * as sfx from './sfx.js';
import { PRESETS, pickStartLevel, pixelRatioFor, createAutoQuality } from './quality.js';

const $ = (id) => document.getElementById(id);
// Shown on the welcome card, so a stale browser cache is easy to spot after an update.
export const BUILD = '2026-12-25 · Smoother: automatic graphics quality';
$('build').textContent = 'Version ' + BUILD;
const lv = L.levelY;
const isTouch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);
// Phones and tablets: lighter graphics so the walkthrough loads and runs smoothly (no ambient
// occlusion pass, smaller shadow map, at most 1.5× pixel density). ?lite forces it, ?full turns it off.
const QS = new URLSearchParams(location.search);
const LITE = QS.has('lite') || (isTouch && !QS.has('full'));
const CENTER = new THREE.Vector3(6.4, 0, 7.6);

// ---------- renderer / scene ----------
// No multisampling on the screen itself: every view is drawn through the post-processing chain,
// whose SMAA pass smooths edges. Multisampling the final full-screen copy only cost memory and time.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// AgX keeps saturated materials (terracotta jali, foliage) from going flat and handles
// bright sky and sun highlights more like a camera than ACES does.
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
$('app').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const t = document.getElementById('toast'); t.textContent = 'The graphics card was reset. Reloading…'; t.classList.add('show');
  setTimeout(() => location.reload(), 1500);
});
const labelRenderer = new CSS2DRenderer({ element: $('labels') });
labelRenderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
// Image-based light comes from the sky itself (see updateEnvironment). The old RoomEnvironment
// was an indoor studio box, so every window and ACP panel reflected a grey room.
// Distance haze: matches the horizon colour every time the hour changes.
scene.fog = new THREE.FogExp2('#d6e6f3', 0.0065);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 600);
camera.rotation.order = 'YXZ';
const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
let activeCam = camera;

// sky + lights
const skyU = { top: { value: new THREE.Color('#3d7cc9') }, hor: { value: new THREE.Color('#d6e6f3') }, ground: { value: new THREE.Color('#5d6a4c') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color('#fff2d8') } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0);
      // zenith → horizon with a bright, slightly warm haze band just above the horizon
      vec3 c = mix(hor, top, pow(h, 0.45));
      c = mix(c, hor * 1.06 + vec3(0.02, 0.015, 0.0), exp(-h * 18.0) * 0.6);
      float s = max(dot(d, normalize(sunDir)), 0.0);
      // sun disc, tight glow and wide Mie halo
      c += sunCol * (smoothstep(0.99985, 0.99995, s) * 6.0 + pow(s, 64.0) * 0.35 + pow(s, 6.0) * 0.12);
      // below the horizon: ground bounce colour, blended into the haze so there is no seam
      if (d.y < 0.0) c = mix(hor * 0.9, ground, clamp(-d.y * 6.0, 0.0, 1.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}));
sky.renderOrder = -1; scene.add(sky);
// Sky-only scene for the PMREM environment (reflections + ambient light that follow the hour).
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(sky.geometry, sky.material));
let envRT = null;
function updateEnvironment() {
  const next = pmrem.fromScene(envScene, 0.0, 1, 1000);
  if (typeof photo !== 'undefined' && photo) photo.env = next.texture; // Photo mode owns scene.environment; restore to the fresh sky on exit
  else scene.environment = next.texture;
  if (envRT) envRT.dispose();
  envRT = next;
}
const SKY = { dayT: new THREE.Color('#4a86cc'), dayH: new THREE.Color('#e6edf2'), setT: new THREE.Color('#4a5f9a'), setH: new THREE.Color('#f3a868'), nT: new THREE.Color('#050b18'), nH: new THREE.Color('#1b2742') };
const hemi = new THREE.HemisphereLight('#dfe8f2', '#8a7a66', 0.5); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 120 });
sun.target.position.copy(CENTER).setY(6); scene.add(sun, sun.target);
const POOL = [];
const photoLights = [];
for (let i = 0; i < 8; i++) { const p = new THREE.PointLight('#ffd9a8', 0, 7, 2); p.castShadow = false; scene.add(p); POOL.push(p); }

// ---------- build ----------
const state = { view: 'walk', floor: 1, isolate: false, theme: 'minimal', time: 10, started: false, tour: null, weather: 'clear' };
applyTheme(L.THEMES[state.theme]);
const house = buildHouse();
// Extras load asynchronously. Their lamps and materials must be collected after they exist,
// otherwise street lamps, gate light and path lights never glow at night.
const extrasReady = attachExtras(THREE, scene).then(() => {
  dressShrubs(scene);
  collectLampMats(scene);
  if (typeof setTime === 'function') setTime(state.time);
  renderer.shadowMap.needsUpdate = true;
}).catch((e) => console.error('extras failed', e));
const site = buildSite(THREE, scene);
scene.add(site.group);
// Road, median, and neighbour walls come from the exported list. Trees and cars stay on the buildSite return.
const siteColliders = [...streetColliders, ...(site.colliders || []).filter((c) => !streetColliders.includes(c))];
house.levels.forEach((g) => scene.add(g));
scene.add(house.site);
// Working lift (Phase D). Landing doors, call buttons and displays hang on their floor's level
// group so they hide with it; the car is its own group.
const elevator = createElevator(THREE, { levelY: lv, config: { sound: loadNav().liftSound } });
scene.add(elevator.group);
elevator.landingGroups.forEach((g, f) => house.levels[f].add(g));
// Lift mirror (Phase K): a real reflection, drawn only while you are inside the car.
const liftMirror = (() => {
  const m = elevator.mirror; if (!m) return null;
  const w = m.x1 - m.x0, h = m.y1 - m.y0, res = LITE ? 256 : 512;
  const r = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: res, textureHeight: Math.round(res * h / w), color: 0xc4ccd0, clipBias: 0.003 });
  r.position.set((m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, m.z - 0.003); r.rotation.y = Math.PI; r.visible = false; r.name = 'lift-mirror';
  elevator.car.add(r);
  // The mirror only sees the car and the landing in front of it: draw just this floor (and no
  // street, trees or other floors) for the reflection, which halves its cost.
  const draw = r.onBeforeRender.bind(r);
  r.onBeforeRender = (rend, sc, cam) => {
    // once per frame: the ambient-occlusion pass draws the scene a second time
    if (r.userData.frame === frameNo) return; r.userData.frame = frameNo;
    const k = levelOf(elevator.logic.y + 0.05);
    // furniture, people and room details are behind the lobby walls: the mirror cannot see them
    const hide = [house.site, rain, ...house.levels.filter((g, n) => n !== k), ...FURN.groups, ...family.people.map((p) => p.rig.root),
      ...lights.switches.map((s) => s.group), ...doors.doors.flatMap((d) => d.leaves.map((l) => l.pivot))];
    const keep = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    try { draw(rend, sc, cam); } finally { hide.forEach((o, i) => (o.visible = keep[i])); }
  };
  return r;
})();
// The family (Phase E). Each person hangs on their floor's level group so they hide with it.
const family = createFamily(THREE, { levelY: lv, config: { enabled: loadNav().family } });
family.people.forEach((p) => house.levels[p.floor].add(p.rig.root));
// Doors (Phase F): main, bedroom and bathroom doors swing open and shut.
// Room lights (Phase G): a switch beside every room's door.
const lights = createLights(THREE, { roomAt, levelY: lv });
lights.switches.forEach((s) => house.levels[s.level].add(s.group));
const doors = createDoors(house.doors, { levelOf: (y) => (y < 2.5 ? 0 : Math.max(1, Math.min(4, Math.round((y - 4.05) / 3.3) + 1))) });
const lampMats = new Set(), allMats = new Set();
let envFactor = 1;
let FURN = { groups: [], colliders: [], lamps: [] };
let interiors = null; // Phase I: TV, fridge, wardrobes, curtains, bedside lamps, sit and lie
let furnitureMod = null;

function collectLampMats(root) {
  root.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.userData.isLamp) lampMats.add(m); if ('envMapIntensity' in m && !m.userData.envSet) { m.userData.envBase = m.userData.envBase ?? (m === M.glass() ? 2.2 : m.transparent ? 1.2 : 0.45); m.envMapIntensity = m.userData.envBase * envFactor; m.userData.envSet = true; allMats.add(m); } }); });
}
collectLampMats(scene);

async function loadFurniture() {
  try { furnitureMod = furnitureMod || (await import('./furniture.js')); } catch (e) { console.error('furniture failed to load', e); return; }
  const disposed = new Set();
  FURN.groups.forEach((g) => { g.traverse((o) => { if (o.isMesh && !disposed.has(o.geometry)) { disposed.add(o.geometry); o.geometry.dispose(); } }); g.parent && g.parent.remove(g); });
  FURN = { groups: [], colliders: [], lamps: [] };
  try {
    const flat = furnitureMod.buildFurniture(THREE, L, state.theme);
    // Curtain stacks move (Phase I): merge each on its own and keep it out of the big merge.
    const stacks = []; flat.group.traverse((o) => { if (o.userData.curtainStack) stacks.push(o); });
    for (const st of stacks) { mergeByMaterial(st); st.children.forEach((c) => (c.userData.noMerge = true)); }
    mergeByMaterial(flat.group);
    const furnGroups = {}, floorLamps = {};
    for (const n of L.LEVELS.flatFloors) {
      const g = n === 1 ? flat.group : flat.group.clone();
      g.position.y = lv(n); house.levels[n].add(g); FURN.groups.push(g); furnGroups[n] = g; floorLamps[n] = [];
      for (const c of flat.colliders) FURN.colliders.push({ ...c, y0: c.y0 + lv(n), y1: c.y1 + lv(n) });
      for (const l of flat.lamps) { const c = { ...l, y: l.y + lv(n), level: n }; FURN.lamps.push(c); floorLamps[n].push(c); }
    }
    if (interiors) interiors.dispose();
    closeInfo();
    interiors = createInteriors(THREE, { hotspots: flat.hotspots, floors: L.LEVELS.flatFloors, levelY: lv, floorGroups: house.levels, furnGroups, floorLamps, roomAt, lampLit: (l) => !!lights.lampLight(l, lampsOn) });
    const gr = furnitureMod.buildGround(THREE, L, state.theme);
    mergeByMaterial(gr.group); house.levels[0].add(gr.group); FURN.groups.push(gr.group);
    FURN.colliders.push(...gr.colliders);
    FURN.lamps.push(...gr.lamps.map((l) => ({ ...l, level: 0 })));
  } catch (e) { console.error('furniture build error', e); }
  collectLampMats(scene);
  allColliders = [...house.colliders, ...elevator.colliders, ...family.colliders, ...FURN.colliders, ...siteColliders, ...(typeof designColliders !== 'undefined' ? designColliders : [])];
  rebuildLamps();
  if (state.sampleFurn === false) setSampleFurniture(false);
  setTime(state.time); renderer.shadowMap.needsUpdate = true;
}
let allColliders = [...house.colliders, ...elevator.colliders, ...family.colliders, ...siteColliders];
let allLamps = [...house.lamps], designLamps = [];
// Sample furniture lamps go dark when the sample furniture is hidden; your own design's lights join in.
// In a room where you designed a false ceiling or lights, the sample ceiling lights go dark.
let designLitRooms = [];
const replacedByDesign = (l) => l.type === 'ceiling' && designLitRooms.some((r) => r.level === l.level && l.x > r.x[0] && l.x < r.x[1] && l.z > r.z[0] && l.z < r.z[1]);
function rebuildLamps() { allLamps = [...house.lamps, ...FURN.lamps.filter((l) => (state.sampleFurn !== false || !(l.level >= 1 && l.level <= 3)) && !replacedByDesign(l)), ...designLamps]; }

// ---------- time of day ----------
const cWarm = new THREE.Color('#ffb070'), seasonSun = new THREE.Color(), tmpC = new THREE.Color();
let lampsOn = false;
// Ahilyanagar: summer Mar–May, monsoon Jun–Sep, winter the rest of the year.
function seasonKey(date = new Date()) {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return 'summer';
  if (m >= 5 && m <= 8) return 'monsoon';
  return 'winter';
}
// soft: called many times a second (day cycle, dragging the time slider). Re-drawing the sky
// lighting and the sun's shadows is the slow part (tens of ms on laptop graphics), so a soft call
// only does it when the clock has moved far enough to see, or the lamps or night switch over.
let envAt = -99, shadowAt = -99, envKey = '';
function setTime(t, soft = false) {
  state.time = t;
  const h = Math.floor(t), m = Math.round((t - h) * 60);
  $('timeLbl').textContent = `${String(h).padStart(2, '0')}:${String(m === 60 ? 0 : m).padStart(2, '0')}`;
  const sp = sunPosition(t); // east → south → west; see daylight.js
  const el = sp.elevation;
  const dir = new THREE.Vector3(sp.direction.x, sp.direction.y, sp.direction.z);
  const night = t >= 19.1 || t < 6.2;
  const k = Math.max(0, Math.sin(el));
  sun.position.copy(CENTER).setY(6).addScaledVector(dir, 50);
  sun.intensity = night ? 0 : 0.6 + 3.2 * Math.pow(k, 0.6);
  seasonSun.set(sunTint[seasonKey()]);
  tmpC.copy(cWarm).lerp(seasonSun, Math.min(1, k * 2)); sun.color.copy(tmpC);
  skyU.sunDir.value.copy(dir);
  const warm = 1 - Math.min(1, k * 2.2);
  if (night) { skyU.top.value.copy(SKY.nT); skyU.hor.value.copy(SKY.nH); skyU.sunCol.value.set('#000000'); }
  else { skyU.top.value.copy(SKY.dayT).lerp(SKY.setT, warm); skyU.hor.value.copy(SKY.dayH).lerp(SKY.setH, warm); skyU.sunCol.value.copy(tmpC); }
  skyU.ground.value.set(night ? '#0b0f14' : '#5d6a4c').multiplyScalar(night ? 1 : 0.35 + 0.65 * Math.min(1, k * 2));
  // Weather (Phase K): clouds grey the sky and soften the sun; rain darkens more and thickens the haze.
  const W = WEATHER[state.weather] || WEATHER.clear;
  if (W.grey > 0) {
    tmpC.set(night ? '#0c1018' : '#9aa3ab'); skyU.top.value.lerp(tmpC, W.grey);
    tmpC.set(night ? '#151a22' : '#b9c0c6'); skyU.hor.value.lerp(tmpC, W.grey);
    skyU.sunCol.value.multiplyScalar(1 - W.grey * 0.85);
  }
  scene.fog.color.copy(skyU.hor.value).multiplyScalar(night ? 0.8 : 0.97);
  scene.fog.density = (night ? 0.009 : 0.0065 - 0.002 * k) * W.fog;
  sun.intensity *= W.sun;
  hemi.intensity = night ? 0.12 : 0.2 + 0.4 * k;
  hemi.intensity *= W.hemi;
  hemi.color.set(night ? '#3a4a70' : '#dfe8f2');
  renderer.toneMappingExposure = night ? 1.6 : 1.2 + 0.25 * k;
  envFactor = night ? 0.12 : 0.35 + 0.65 * Math.min(1, k * 1.6);
  allMats.forEach((mm) => (mm.envMapIntensity = mm.userData.envBase * envFactor));
  lampsOn = t >= 17.6 || t < 6.8;
  { bloom.strength = night ? 0.7 : lampsOn ? 0.45 : 0.25; bloom.threshold = night ? 0.9 : 1.35; }
  const em = lampsOn ? (night ? 3.0 : 2.0) : 0.05;
  // Sign and jali carry an emissive map of their artwork. That is not a lamp, and the path tracer
  // would treat a boosted emissiveIntensity as an area light.
  lampMats.forEach((mm) => { if (!(mm.map && mm.emissiveMap)) mm.emissiveIntensity = mm.userData.designGlow ? Math.min(em, 1.2) : em; });
  const win = M.glass();
  win.emissive.set('#ffd2a8');
  win.emissiveIntensity = nightWindowGlow(t) * 2.4;
  const key = `${night}|${lampsOn}|${state.weather}`;
  if (!soft || key !== envKey || Math.abs(t - envAt) >= 0.25) { updateEnvironment(); envAt = t; envKey = key; }
  if (!soft || Math.abs(t - shadowAt) >= 0.1) { renderer.shadowMap.needsUpdate = true; shadowAt = t; }
  assignPool(true);
}

// ---------- weather (Phase K) ----------
const WEATHER = { clear: { grey: 0, sun: 1, hemi: 1, fog: 1 }, cloudy: { grey: 0.65, sun: 0.35, hemi: 1.25, fog: 1.6 }, rain: { grey: 0.85, sun: 0.15, hemi: 1.05, fog: 2.6 } };
// Rain: short streaks in a box that follows the camera; hidden when you are indoors.
const RAIN_N = LITE ? 2200 : 5000, RAIN_BOX = [22, 14, 22];
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) { const x = (Math.random() - 0.5) * RAIN_BOX[0], y = Math.random() * RAIN_BOX[1], z = (Math.random() - 0.5) * RAIN_BOX[2]; rainPos.set([x, y, z, x + 0.03, y - 0.55, z + 0.015], i * 6); }
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#8fa3b8', transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
rain.frustumCulled = false; rain.visible = false; rain.name = 'rain'; scene.add(rain);
function updateRain(dt) {
  const on = state.weather === 'rain' && !photo;
  const p = camera.position;
  const indoors = on && (state.view === 'walk' || state.tour) && (() => { const r = roomAt(p.x, p.z, p.y - 1.6); return !!r && !/Terrace|Balcony|Parking|Forecourt|Main Road|Walkway|Garden|Sit-out|Deck/i.test(r); })();
  rain.visible = on && !indoors;
  sfx.rain(on, indoors);
  if (!rain.visible) return;
  rain.position.set(p.x, Math.max(0, p.y - RAIN_BOX[1] / 2), p.z);
  const a = rainGeo.attributes.position.array, fall = 9.5 * dt;
  for (let i = 0; i < RAIN_N; i++) { const o = i * 6; a[o + 1] -= fall; a[o + 4] -= fall; if (a[o + 4] < 0) { a[o + 1] += RAIN_BOX[1]; a[o + 4] += RAIN_BOX[1]; } }
  rainGeo.attributes.position.needsUpdate = true;
}
function setWeather(w) {
  state.weather = WEATHER[w] ? w : 'clear';
  document.querySelectorAll('#weatherChips button').forEach((b) => b.classList.toggle('on', b.dataset.w === state.weather));
  setTime(state.time);
}

// point-light pool: nearest lamps on the relevant level
let poolTimer = 0;
function assignPool(force) {
  const lvl = state.view === 'walk' || state.tour ? playerLevel() : state.floor === 'all' ? 1 : state.floor;
  const ref = state.view === 'walk' || state.tour ? camera.position : new THREE.Vector3(CENTER.x, lv(Math.min(lvl, 4)) + 1.5, CENTER.z);
  // Only lamps whose room is switched on (or Auto after dusk) can take one of the few real lights.
  const cands = allLamps.filter((l) => l.level === lvl).map((l) => ({ l, on: lights.lampLight(l, lampsOn), d: (l.x - ref.x) ** 2 + (l.y - ref.y) ** 2 + (l.z - ref.z) ** 2 })).filter((c) => c.on).sort((a, b) => a.d - b.d);
  POOL.forEach((p, i) => {
    const c = cands[i];
    if (!c) { p.intensity = 0; return; }
    p.position.set(c.l.x, c.l.y - 0.05, c.l.z);
    p.color.set(c.on.color || c.l.color || '#ffd9a8');
    p.intensity = (c.l.type === 'lamp' ? 2.2 : c.l.type === 'pendant' ? 3.0 : 2.4) * c.on.k * (lampsOn ? 1 : 1.6) * (c.l.scale ?? 1);
    p.distance = c.l.type === 'lamp' ? 4 : 6;
  });
  lights.refresh(lampsOn);
}

// ---------- player / walk ----------
const nav = loadNav();
const player = { x: 6.4, z: -4.6, feet: -0.3, yaw: Math.PI, pitch: 0.18, vx: 0, vz: 0 };
const keys = {};
const levelOf = (feet) => (feet < 2.5 ? 0 : Math.max(1, Math.min(4, Math.round((feet - 4.05) / 3.3) + 1)));
function playerLevel() { return levelOf(player.feet); }
function blocked(x, z, feet, skipFamily = false, r = 0.22) {
  const ya = feet + 0.35, yb = feet + 1.75;
  for (const c of allColliders) {
    if (c.off || c.y1 < ya || c.y0 > yb || (skipFamily && c.family)) continue;
    const nx = Math.max(c.x0, Math.min(x, c.x1)), nz = Math.max(c.z0, Math.min(z, c.z1));
    if ((nx - x) ** 2 + (nz - z) ** 2 < r * r) return true;
  }
  return false;
}
// How deep the body overlaps colliders (0 when clear). Used to let a walker who ended up inside
// furniture (floor jump, end of the tour) step back out instead of being frozen.
function overlap(x, z, feet) {
  const r = 0.22, ya = feet + 0.35, yb = feet + 1.75; let sum = 0;
  for (const c of allColliders) {
    if (c.off || c.y1 < ya || c.y0 > yb) continue;
    const nx = Math.max(c.x0, Math.min(x, c.x1)), nz = Math.max(c.z0, Math.min(z, c.z1));
    const d = Math.hypot(nx - x, nz - z);
    if (d < r) sum += r - d + (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 ? Math.min(x - c.x0, c.x1 - x, z - c.z0, c.z1 - z) : 0);
  }
  return sum;
}
// Zebra on the east road (site.js): stripes x 3.4–9.4, centred z −8.15, 8.4 m long.
function onCrosswalk(x, z) {
  return x >= 3.15 && x <= 9.65 && z <= -3.85 && z >= -12.5;
}
// Floor under the walker: the lift car inside the shaft, the house everywhere else.
function walkFloor(x, z, y) { const e = elevator.floorAt(x, z, y); return e === undefined ? groundHeight(x, z, y) : e; }
function tryMove(nx, nz) {
  if (onCrosswalk(nx, nz)) return false;
  const h = walkFloor(nx, nz, player.feet);
  if (h == null || h - player.feet > 0.5 || player.feet - h > 1.2) return false;
  // (An old rule here refused any floor below +0.40 under the first-floor slab. That slab is
  // 3.90 m up, and the rule shut the lower steps of the entrance walkway, so it was removed.
  // The slab itself is a collider: see house.js slab().)
  const f = Math.max(h, player.feet);
  if (blocked(nx, nz, f)) {
    const now = overlap(player.x, player.z, player.feet);
    if (!(now > 0 && overlap(nx, nz, f) < now - 1e-5)) return false; // only moves that get you out
  }
  player.x = nx; player.z = nz; player.targetFeet = h; return true;
}
// Walking at an angle into the corner of a wall or column blocks both axes at once. Slide round
// the corner instead: move along the tangent of the nearest blocking corner by the part of the
// intended step that points that way. Head-on into a flat wall gives no tangent part: you stop.
function cornerSlide(dx, dz) {
  const feet = player.feet, ya = feet + 0.35, yb = feet + 1.75;
  let best = null, bd = 0.3;
  for (const c of allColliders) {
    if (c.off || c.y1 < ya || c.y0 > yb) continue;
    const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1));
    const d = Math.hypot(player.x - nx, player.z - nz);
    if (d > 1e-4 && d < bd) { bd = d; best = { nx: (player.x - nx) / d, nz: (player.z - nz) / d }; }
  }
  if (!best) return false;
  const tx = -best.nz, tz = best.nx, along = dx * tx + dz * tz;
  if (Math.abs(along) < 1e-5) return false;
  return tryMove(player.x + tx * along, player.z + tz * along);
}
function resetPlayer() {
  // Forecourt in front of the steps, off the zebra (spawn used to be z −4.6, on the stripes).
  const z = -2.2;
  const feet = groundHeight(6.4, z, 0);
  const h = feet == null || feet < -0.2 ? 0 : feet;
  Object.assign(player, { x: 6.4, z, feet: h, targetFeet: h, yaw: Math.PI, pitch: 0.12, vx: 0, vz: 0 });
}
resetPlayer();
let lastRoom = null, toastT = 0;
let stepDist = 0;
function updateWalk(dt) {
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz += 1; if (keys.KeyS || keys.ArrowDown) fz -= 1;
  if (keys.KeyA || keys.ArrowLeft) fx -= 1; if (keys.KeyD || keys.ArrowRight) fx += 1;
  fx += joy.x; fz += -joy.y;
  const len = Math.hypot(fx, fz); if (len > 1) { fx /= len; fz /= len; }
  // Sitting or lying (Phase I): any move key stands you up where you were.
  if (player.pose) {
    if (len > 0.3) standUp();
    else {
      const tr0 = 1.6 * nav.sensitivity * dt;
      if (hold.turnL) player.yaw += tr0; if (hold.turnR) player.yaw -= tr0;
      if (hold.lookU) player.pitch = Math.min(1.3, player.pitch + tr0 * 0.7); if (hold.lookD) player.pitch = Math.max(-1.3, player.pitch - tr0 * 0.7);
      const ps = player.pose;
      camera.position.set(ps.cx, ps.cy, ps.cz); camera.rotation.set(player.pitch, player.yaw, 0);
      setWhere(playerLevel(), roomAt(player.x, player.z, player.feet));
      return;
    }
  }
  const speed = (keys.ShiftLeft || keys.ShiftRight || padRun ? 2.8 : 1.4) * nav.speed;
  // On-screen turn and look buttons (held down)
  const tr = 1.6 * nav.sensitivity * dt;
  if (hold.turnL) player.yaw += tr; if (hold.turnR) player.yaw -= tr;
  if (hold.lookU) player.pitch = Math.min(1.3, player.pitch + tr * 0.7); if (hold.lookD) player.pitch = Math.max(-1.3, player.pitch - tr * 0.7);
  const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
  // forward = -z rotated by yaw
  const tx = (-sy * fz + cy * fx) * speed, tz = (-cy * fz - sy * fx) * speed;
  const a = 1 - Math.exp(-dt * 10);
  player.vx += (tx - player.vx) * a; player.vz += (tz - player.vz) * a;
  const dx = player.vx * dt, dz = player.vz * dt;
  const okx = Math.abs(dx) > 1e-5 && tryMove(player.x + dx, player.z);
  const okz = Math.abs(dz) > 1e-5 && tryMove(player.x, player.z + dz);
  if (!okx) player.vx = 0;
  if (!okz) player.vz = 0;
  if (!okx && !okz && Math.hypot(dx, dz) > 1e-5) cornerSlide(dx, dz);
  if (player.targetFeet == null) player.targetFeet = walkFloor(player.x, player.z, player.feet) ?? player.feet;
  player.feet += (player.targetFeet - player.feet) * Math.min(1, dt * 12);
  // Riding the lift: stand on the car floor exactly, so you move with it.
  if (elevator.inCar(player.x, player.z, player.feet)) player.feet = player.targetFeet = elevator.logic.y;
  // footsteps: one every ~0.65 m on the move
  stepDist += Math.hypot(dx, dz);
  if (stepDist > 0.65) { stepDist = 0; if (nav.footsteps && state.started && !state.tour) sfx.footstep(0.9); }
  const bob = nav.headBob && !nav.reducedMotion && Math.hypot(player.vx, player.vz) > 0.2 ? Math.sin(performance.now() / 160) * 0.012 : 0;
  camera.position.set(player.x, player.feet + 1.6 + bob, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  if (state.started && !state.tour && playerLevel() !== state.floor) { state.floor = playerLevel(); syncFloorChips(); }
  // room toast
  const rn = roomAt(player.x, player.z, player.feet);
  if (rn && rn !== lastRoom) { lastRoom = rn; showToast(rn); }
  setWhere(playerLevel(), rn);
}
// Always-visible "where am I": floor and room, under the minimap.
const FLOOR_NAMES = ['Stilt (ground)', '1st floor', '2nd floor', '3rd floor', 'Terrace'];
let whereTxt = '';
function setWhere(k, room) {
  const floor = FLOOR_NAMES[k] ?? '';
  const txt = room && room !== floor && room !== 'Terrace' ? `<b>${floor}</b> · ${room}` : `<b>${floor}</b>`;
  if (txt !== whereTxt) { whereTxt = txt; $('where').innerHTML = txt; }
}
function showToast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

// ---------- interaction: look at a button and press E (or tap the prompt) ----------
const ray = new THREE.Raycaster(); ray.far = 2.2;
const CENTER_NDC = new THREE.Vector2(0, 0);
const targetMeshes = elevator.targets.map((t) => t.mesh);
let focus = null;
function findFocus() {
  if (state.view !== 'walk' || state.tour || !state.started) return null;
  ray.setFromCamera(CENTER_NDC, camera);
  const hit = ray.intersectObjects(targetMeshes, false)[0];
  if (hit) return elevator.targets.find((t) => t.mesh === hit.object);
  const person = family.nearest(player.x, player.z, player.feet, player.yaw);
  if (person) return { label: `Talk to ${person.role}`, action: () => openTalk(person), person };
  const lift = nearLiftDoor();
  if (lift) return lift;
  // Switch, door and furniture can all be near at once: take the one most straight ahead.
  const cands = [];
  const aim = (x, z) => { const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / d; };
  const sw = lights.nearest(player.x, player.z, player.feet, player.yaw);
  if (sw) cands.push({ c: aim(sw.x, sw.z), t: { label: `Control lights (${sw.room})`, action: () => openLights(sw.level, sw.room), quiet: true, sw } });
  const door = doors.nearest(player.x, player.z, player.feet, player.yaw);
  if (door) cands.push({ c: aim(door.x, door.z), t: { label: `${door.open ? 'Close' : 'Open'} the ${door.name}`, action: () => useDoor(door), door, quiet: true } });
  const it = interiors && !player.pose && state.sampleFurn !== false && interiors.nearest(player.x, player.z, player.feet, player.yaw);
  if (it) { const a = interiors.actions(it)[0]; cands.push({ c: aim(it.cx, it.cz) - 0.05, t: { label: a ? `${a.label} · ${it.h.name}` : `Look at the ${it.h.name}`, action: () => useItem(it, a && a.id), item: it, quiet: true } }); }
  cands.sort((p, q) => q.c - p.c);
  return cands.length ? cands[0].t : null;
}
// Standing in the lobby in front of the lift door and facing it is enough to call the lift:
// nobody should have to aim the screen centre at a 4 cm button.
function nearLiftDoor() {
  const p = player;
  if (p.x < 8.0 || p.x > 11.6 || p.z < 5.9 || p.z > 7.36) return null;
  const f = [0, 1, 2, 3, 4].find((n) => Math.abs(p.feet - lv(n)) < 0.3);
  if (f == null) return null;
  const toX = 10.25 - p.x, toZ = 7.36 - p.z, d = Math.hypot(toX, toZ) || 1;
  const facing = (-Math.sin(p.yaw) * toX - Math.cos(p.yaw) * toZ) / d; // cos of angle to the door
  if (facing < 0.5) return null;
  return elevator.targets.find((t) => t.where === f);
}
function interact(t = focus) {
  if (!t) return false;
  t.action(); if (!t.person && !t.quiet) showToast(t.label === 'Call the lift' ? 'Lift called' : t.label);
  return true;
}
// Room things (Phase I): E does the main action (TV on, open the fridge, sit down) and shows the
// piece's card: name, room, size, material and any other actions (e.g. sit on the bed).
let infoItem = null;
function useItem(it, id) {
  if (id === 'toggle') { const on = interiors.toggle(it); sfx.click(); if (it.lamp) assignPool(true); else if (it.kind === 'fridge' || it.kind === 'wardrobe') sfx.doorSwing(on); }
  else if (id === 'sit' || id === 'sitbed' || id === 'lie') takePose(it, id);
  openInfo(it);
}
function openInfo(it) {
  infoItem = it; const c = interiors.card(it);
  $('infoName').textContent = c.name; $('infoRoom').textContent = `${c.room || ''}${c.room ? ' · ' : ''}${FLOOR_NAMES[it.level]}`;
  $('infoSize').textContent = c.size; $('infoMat').textContent = c.material; $('infoDesc').textContent = c.desc;
  const box = $('infoActs'); box.innerHTML = '';
  for (const a of c.actions) { const b = document.createElement('button'); b.textContent = a.label; b.onclick = () => useItem(it, a.id); box.appendChild(b); }
  if (player.pose) { const b = document.createElement('button'); b.textContent = 'Stand up'; b.onclick = () => { standUp(); openInfo(it); }; box.appendChild(b); }
  $('infoPanel').classList.remove('hidden');
}
function closeInfo() { infoItem = null; $('infoPanel').classList.add('hidden'); }
$('infoClose').onclick = () => closeInfo();
function takePose(it, id) {
  const h = it.h, y = it.y;
  if (!player.pose) player.pose = { x: player.x, z: player.z, feet: player.feet, yaw: player.yaw };
  const face = Math.atan2(-h.nx, -h.nz); // yaw that looks out of the piece's front
  if (id === 'lie') {
    // head on the pillow, looking at the ceiling
    Object.assign(player.pose, { kind: 'lie', cx: h.head[0], cy: y + h.head[1] + 0.22, cz: h.head[2] });
    player.yaw = face; player.pitch = 1.2;
  } else {
    const p = id === 'sitbed' ? h.lie : h.seat;
    Object.assign(player.pose, { kind: 'sit', cx: p[0] + h.nx * 0.05, cy: y + p[1] + 0.72, cz: p[2] + h.nz * 0.05 });
    player.yaw = face; player.pitch = -0.05;
  }
  player.vx = player.vz = 0;
  showToast(id === 'lie' ? 'Lying down · move to get up' : 'Sitting · move to stand up');
}
function standUp() {
  const ps = player.pose; if (!ps) return;
  player.pose = null; player.x = ps.x; player.z = ps.z; player.feet = player.targetFeet = ps.feet; player.pitch = 0.05;
  if (infoItem) openInfo(infoItem);
}
// Light panel for one room: Auto / On / Off, brightness, colour.
let lightRoom = null;
function openLights(level, room) {
  lightRoom = { level, room }; sfx.click();
  $('lpRoom').textContent = room; $('lpFloor').textContent = ['', '1st floor', '2nd floor', '3rd floor'][level] || '';
  syncLightUI(); $('lightPanel').classList.remove('hidden');
}
function syncLightUI() {
  if (!lightRoom) return;
  const st = lights.get(lightRoom.level, lightRoom.room);
  document.querySelectorAll('#lightPanel [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
  document.querySelectorAll('#lightPanel [data-color]').forEach((b) => b.classList.toggle('on', b.dataset.color === st.color));
  $('lpBright').value = st.bright; $('lpBrightLbl').textContent = Math.round(st.bright * 100) + '%';
}
function setLight(patch) { if (!lightRoom) return; lights.set(lightRoom.level, lightRoom.room, patch); sfx.click(); syncLightUI(); assignPool(true); }
document.querySelectorAll('#lightPanel [data-mode]').forEach((b) => (b.onclick = () => setLight({ mode: b.dataset.mode })));
document.querySelectorAll('#lightPanel [data-color]').forEach((b) => (b.onclick = () => setLight({ color: b.dataset.color })));
$('lpBright').oninput = (e) => setLight({ bright: parseFloat(e.target.value) });
$('lpClose').onclick = () => { lightRoom = null; $('lightPanel').classList.add('hidden'); };
// Automatic day cycle (Phase H): the clock runs 6:00 → 22:00 and wraps to the morning.
// The scene is re-lit twice a second, not every frame (setTime redraws shadows).
let cycleAcc = 0;
function stepDayCycle(dt) {
  if (!$('dayCycle').checked || photo) return;
  cycleAcc += dt;
  if (cycleAcc < 1) return;
  const secPerHour = parseFloat($('dayRate').value) || 30;
  let t = state.time + cycleAcc / secPerHour; cycleAcc = 0;
  if (t >= 22) t = 6;
  $('time').value = t; setTime(t, true);
}
$('dayCycle').onchange = () => { cycleAcc = 0; showToast($('dayCycle').checked ? 'Day cycle on' : 'Day cycle off'); };
function useDoor(d) {
  const r = doors.toggle(d, (c) => { const R = 0.22; const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1)); return (nx - player.x) ** 2 + (nz - player.z) ** 2 < R * R && player.feet < c.y1 && player.feet + 1.75 > c.y0; });
  if (!r.ok) { showToast(r.reason); return; }
  sfx.doorSwing(r.open);
}
// Talking to a family member: they turn to you, wave, talk; the panel shows who and their line.
let talking = null;
function openTalk(p, initiated = false) {
  const r = family.talk(p, camera.position, { initiated });
  talking = p;
  $('talkRole').textContent = r.role; $('talkWhere').textContent = `${r.floor} · ${r.place}`; $('talkLine').textContent = `“${r.line}”`;
  $('talkYou').textContent = ''; $('talkYou').classList.add('hidden');
  const box = $('talkChoices'); box.innerHTML = '';
  r.choices.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => sayChoice(i); box.appendChild(b); });
  $('talkPanel').classList.toggle('came', initiated);
  $('talkPanel').classList.remove('hidden');
  if (initiated) sfx.greet();
}
// Pick what to say (click, tap or keys 1-3 while the panel is open).
function sayChoice(i) {
  if (!talking) return;
  const r = family.reply(talking, i); if (!r) return;
  sfx.click();
  $('talkYou').textContent = `You: ${r.you}`; $('talkYou').classList.remove('hidden');
  $('talkLine').textContent = `“${r.line}”`;
  $('talkChoices').querySelectorAll('button').forEach((b, j) => b.classList.toggle('said', j === i));
}
// Somebody came to you (or called out from their seat).
family.hooks.onApproach = (p) => { if (!talking && state.view === 'walk' && !state.tour && state.started && !player.pose) openTalk(p, true); };
family.hooks.onStep = (p) => { if (!nav.footsteps) return; const P = family.where(p), d = Math.hypot(P[0] - player.x, P[1] - player.z); if (d < 8) sfx.footstep(0.6 * Math.max(0.1, 1 - d / 8)); };
function closeTalk() { if (!talking) return; family.endTalk(talking); talking = null; $('talkPanel').classList.add('hidden'); }
$('talkClose').onclick = () => closeTalk();
const inLift = () => state.view === 'walk' && !state.tour && state.started && elevator.inCar(player.x, player.z, player.feet);
// Inside the car: G, 1, 2, 3, T pick a floor; O opens, C closes.
const LIFT_KEYS = { KeyG: 0, Digit0: 0, Digit1: 1, Digit2: 2, Digit3: 3, KeyT: 4, Digit4: 4, KeyO: 'open', KeyC: 'close' };
function liftKey(k) {
  if (k === 'open') { elevator.openDoors(); showToast('Open doors'); return; }
  if (k === 'close') { elevator.closeDoors(); showToast('Close doors'); return; }
  const r = elevator.press(k);
  showToast(r.reason === 'here' ? `Already at ${elevator.labels[k]}` : `Going to ${['Stilt floor (G)', '1st floor', '2nd floor', '3rd floor', 'Terrace (T)'][k]}`);
}
let actTxt = '', panelShown = false;
function updateInteract() {
  focus = findFocus();
  if (focus && talking && focus.person === talking) focus = null; // already talking: no prompt on top of the panel
  const txt = focus ? `${isTouch ? 'Tap' : 'E'} · ${focus.label}` : '';
  if (txt !== actTxt) { actTxt = txt; $('act').textContent = txt; $('act').classList.toggle('hidden', !txt); }
  // walking away (or leaving walk view) ends the conversation
  if (infoItem && !player.pose && (state.view !== 'walk' || state.tour || Math.hypot(player.x - infoItem.cx, player.z - infoItem.cz) > 2.6 || Math.abs(player.feet - infoItem.y) > 0.5)) closeInfo();
  if (talking && (state.view !== 'walk' || state.tour || Math.hypot(player.x - family.where(talking)[0], player.z - family.where(talking)[1]) > 3.4 || Math.abs(player.feet - talking.y) > 0.5)) closeTalk();
  syncLiftTab();
  const show = inLift();
  if (show !== panelShown) { panelShown = show; $('liftPanel').classList.toggle('hidden', !show); }
  if (show) {
    const st = elevator.status();
    document.querySelectorAll('#liftPanel [data-f]').forEach((b) => b.classList.toggle('lit', st.queue.includes(+b.dataset.f) || st.target === +b.dataset.f));
    const ind = $('liftInd'); const v = `${st.dir > 0 && st.state === 'MOVING' ? '▲ ' : st.dir < 0 && st.state === 'MOVING' ? '▼ ' : ''}${st.shown}`;
    if (ind.textContent !== v) ind.textContent = v;
  }
}
$('act').onclick = () => interact();
document.querySelectorAll('#liftPanel button').forEach((b) => (b.onclick = () => liftKey(b.dataset.f != null ? +b.dataset.f : b.dataset.cmd)));

// mouse look (pointer lock, fallback drag)
let dragging = false, lastX = 0, lastY = 0;
let inputLock = false; // a piece of furniture is being dragged
function setInputLock(v) { inputLock = v; orbit.enabled = !v && state.view === 'doll' && !state.tour; orbitO.enabled = !v && state.view === 'plan'; if (v) dragging = false; }
const look = (dx, dy, s = 0.0024) => { if (inputLock) return; s *= nav.sensitivity; player.yaw -= dx * s; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * s)); };
renderer.domElement.addEventListener('click', () => { if (state.view === 'walk' && !state.tour && !isTouch && state.started && !(designMode && designMode.isOpen())) renderer.domElement.requestPointerLock?.(); });
document.addEventListener('mousemove', (e) => {
  if (state.view !== 'walk' || state.tour) return;
  if (document.pointerLockElement === renderer.domElement) look(e.movementX, e.movementY);
  else if (dragging) { look(e.clientX - lastX, e.clientY - lastY, 0.004); lastX = e.clientX; lastY = e.clientY; }
});
renderer.domElement.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('mouseup', () => (dragging = false));
document.addEventListener('pointerlockchange', updateHint);
addEventListener('keydown', (e) => {
  keys[e.code] = true; if (e.code === 'Space' && state.tour) togglePause();
  // Ignore keys typed into a text box. A focused slider or checkbox (Walking settings) must not
  // swallow E: before, E did nothing after you had touched a setting.
  const typing = e.target.closest?.('textarea, select, input:not([type=checkbox]):not([type=range]):not([type=radio])');
  if (e.repeat || state.view !== 'walk' || state.tour || !state.started || typing) return;
  if (e.target.matches?.('input')) e.target.blur();
  if (e.code === 'KeyE') interact();
  else if (inLift() && LIFT_KEYS[e.code] != null) liftKey(LIFT_KEYS[e.code]);
  else if (talking && /^Digit[1-3]$/.test(e.code)) sayChoice(+e.code.slice(5) - 1);
});
addEventListener('keyup', (e) => (keys[e.code] = false));
addEventListener('blur', () => Object.keys(keys).forEach((k) => (keys[k] = false)));

// touch: joystick (left) + look (right)
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
const jEl = $('joy'), jKnob = $('joyKnob');
jEl.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; const r = jEl.getBoundingClientRect(); joy.id = t.identifier; joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
let lookTouch = null;
renderer.domElement.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) if (lookTouch == null) { lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY }; } }, { passive: true });
addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) {
      let dx = t.clientX - joy.cx, dy = t.clientY - joy.cy; const d = Math.hypot(dx, dy), m = 45;
      if (d > m) { dx *= m / d; dy *= m / d; }
      joy.x = dx / m; joy.y = dy / m; jKnob.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (lookTouch && t.identifier === lookTouch.id && state.view === 'walk' && !state.tour) {
      look(t.clientX - lookTouch.x, t.clientY - lookTouch.y, 0.005); lookTouch.x = t.clientX; lookTouch.y = t.clientY;
    }
  }
}, { passive: true });
const endTouches = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; jKnob.style.transform = ''; }
    if (lookTouch && t.identifier === lookTouch.id) lookTouch = null;
  }
};
addEventListener('touchend', endTouches);
addEventListener('touchcancel', endTouches); // a call or notification must not leave you walking

// On-screen walking controls: hold ◀ ▶ to turn, ▲ ▼ to look up and down, Run toggles running.
const hold = { turnL: false, turnR: false, lookU: false, lookD: false };
let padRun = false;
document.querySelectorAll('#touchCtl [data-hold]').forEach((b) => {
  const k = b.dataset.hold;
  const on = (e) => { hold[k] = true; b.classList.add('on'); e.preventDefault(); b.setPointerCapture?.(e.pointerId); };
  const off = () => { hold[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});
$('btnRun').onclick = () => { padRun = !padRun; $('btnRun').classList.toggle('on', padRun); $('btnRun').setAttribute('aria-pressed', String(padRun)); $('btnRun').textContent = padRun ? 'Walk' : 'Run'; };
const padOn = () => (nav.pad == null ? isTouch : nav.pad);

// ---------- orbit / plan ----------
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true; orbit.dampingFactor = 0.08; orbit.maxPolarAngle = Math.PI * 0.49; orbit.minDistance = 6; orbit.maxDistance = 120; orbit.enabled = false;
const orbitO = new OrbitControls(ortho, renderer.domElement);
orbitO.enableRotate = false; orbitO.enableDamping = true; orbitO.screenSpacePanning = true; orbitO.enabled = false;
orbitO.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
orbitO.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };

function floorTop() { return state.floor === 'all' ? 4 : state.floor; }
function applyFloorVisibility() {
  const walk = state.view === 'walk' || state.tour?.inside;
  house.levels.forEach((g, n) => {
    if (walk) { g.visible = true; return; }
    const k = floorTop();
    g.visible = state.floor === 'all' ? true : state.isolate ? n === k : n <= k;
  });
  elevator.car.visible = walk || house.levels[elevator.logic.displayFloor].visible;
  labels.forEach((o) => (o.visible = state.view === 'plan' && !state.tour && state.floor !== 'all' && o.userData.level === state.floor));
  $('labels').style.display = state.view === 'plan' && !state.tour ? '' : 'none';
  assignPool(true);
}
function setDollCam() {
  // Place the camera immediately. A flight from the gate never finishes while frames are slow,
  // and orbit then keeps the view on the railing.
  const k = floorTop();
  const focusY = state.floor === 'all' ? 8 : lv(Math.min(k, 4)) + 1.6;
  const tgt = new THREE.Vector3(CENTER.x, focusY, CENTER.z);
  const dist = 46;
  camera.position.set(CENTER.x - dist * 0.62, focusY + dist * 0.42, CENTER.z + dist * 0.5);
  camera.lookAt(tgt);
  orbit.target.copy(tgt);
  orbit.update();
  flight = null;
}
function fitOrtho() {
  const a = innerWidth / innerHeight, h = a > 1.25 ? 18 : 22 / a;
  const w = h * a; ortho.left = -w / 2; ortho.right = w / 2; ortho.top = h / 2; ortho.bottom = -h / 2; ortho.updateProjectionMatrix();
}
function setPlanCam() {
  const k = floorTop();
  fitOrtho(); ortho.zoom = 1; ortho.up.set(0, 0, -1);
  const y = lv(Math.min(k, 4)) + 30;
  ortho.position.set(CENTER.x, y, CENTER.z); orbitO.target.set(CENTER.x, lv(Math.min(k, 4)), CENTER.z); ortho.lookAt(orbitO.target); orbitO.update();
}

// room labels for plan view
const labels = [];
for (const n of L.LEVELS.flatFloors) for (const r of L.ROOMS) {
  if (r.hidden) continue;
  const d = document.createElement('div'); d.className = 'rlabel';
  d.innerHTML = `${r.name}<small>${formatLabel([r.x[1] - r.x[0], r.z[1] - r.z[0]])}</small>`;
  const o = new CSS2DObject(d); o.position.set((r.x[0] + r.x[1]) / 2, lv(n) + 0.1, (r.z[0] + r.z[1]) / 2); o.userData.level = n; o.visible = false;
  scene.add(o); labels.push(o);
}
for (const s of L.GROUND.shops) { const d = document.createElement('div'); d.className = 'rlabel'; d.innerHTML = `${s.name}<small>${formatLabel([s.x[1] - s.x[0], s.z[1] - s.z[0]])}</small>`; const o = new CSS2DObject(d); o.position.set((s.x[0] + s.x[1]) / 2, 0.8, (s.z[0] + s.z[1]) / 2); o.userData.level = 0; o.visible = false; scene.add(o); labels.push(o); }
{ const d = document.createElement('div'); d.className = 'rlabel'; d.innerHTML = 'Stilt Parking<small>+450 · 7.05 m deep</small>'; const o = new CSS2DObject(d); o.position.set(7.0, 0.5, 11.6); o.userData.level = 0; o.visible = false; scene.add(o); labels.push(o); }

function setView(v) {
  if (photo) exitPhoto();
  if (state.tour && v !== 'tourdoll') stopTour();
  state.view = v === 'tourdoll' ? 'doll' : v;
  document.querySelectorAll('#viewSeg button').forEach((b) => b.classList.toggle('on', b.dataset.view === state.view));
  if (document.pointerLockElement) document.exitPointerLock();
  orbit.enabled = state.view === 'doll'; orbitO.enabled = state.view === 'plan';
  activeCam = state.view === 'plan' ? ortho : camera;
  camera.fov = state.view === 'walk' ? 70 : 45; camera.updateProjectionMatrix();
  if (state.view === 'doll' && v !== 'tourdoll') { if (state.floor === 'all' || state.floor === 0) state.floor = 1; syncFloorChips(); setDollCam(); }
  if (state.view === 'plan') { if (state.floor === 'all') state.floor = 1; syncFloorChips(); setPlanCam(); }
  $('minimap').classList.toggle('hidden', state.view !== 'walk');
  $('where').classList.toggle('hidden', state.view !== 'walk' || !!state.tour);
  syncPad();
  applyFloorVisibility(); updateHint();
}
function syncPad() {
  const show = state.view === 'walk' && !state.tour && state.started && padOn();
  $('joy').classList.toggle('hidden', !show); $('touchCtl').classList.toggle('hidden', !show);
  if (!show) { Object.keys(hold).forEach((k) => (hold[k] = false)); joy.x = joy.y = 0; }
}
function updateHint() {
  const h = $('hint');
  let txt = '';
  if (state.tour) txt = '';
  else if (state.view === 'walk') txt = isTouch ? 'Stick to walk · drag the screen or use ◀ ▶ ▲ ▼ to look · tap the lift prompt' : document.pointerLockElement ? 'WASD / arrows to walk · Shift to hurry · E to call the lift · Esc to free mouse' : 'Click to look around · WASD / arrows to walk · E at the lift door to call it';
  else if (state.view === 'doll') txt = isTouch ? 'Drag to rotate · pinch to zoom · two fingers to pan' : 'Drag to rotate · scroll to zoom · right-drag to pan';
  else txt = 'Drag to pan · scroll / pinch to zoom';
  h.textContent = txt; h.classList.toggle('hidden', !txt || !state.started);
}

// ---------- camera flights ----------
let flight = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function flyTo(pos, target, dur, cb) {
  const fromP = camera.position.clone();
  const fromT = new THREE.Vector3(); camera.getWorldDirection(fromT); fromT.multiplyScalar(5).add(fromP);
  if (state.view === 'doll' && !state.tour) fromT.copy(orbit.target);
  flight = { fromP, fromT, pos: pos.clone(), target: target.clone(), t: 0, dur, cb };
}
function updateFlight(dt) {
  if (!flight) return false;
  flight.t = Math.min(1, flight.t + dt / flight.dur);
  const e = ease(flight.t);
  camera.position.lerpVectors(flight.fromP, flight.pos, e);
  const tg = new THREE.Vector3().lerpVectors(flight.fromT, flight.target, e);
  camera.lookAt(tg);
  if (state.view === 'doll') orbit.target.copy(tg);
  if (flight.t >= 1) { const cb = flight.cb; flight = null; cb && cb(); }
  return true;
}

// ---------- guided tour: walks like a person, through doors ----------
const E = lv(1) + 1.6;
const R = (id) => L.ROOMS.find((r) => r.id === id);
const area = (r) => Math.round((r.x[1] - r.x[0]) * (r.z[1] - r.z[0]) * 10.764);
const STOPS = [
  { name: 'Main Entrance (East Road)', dims: 'Stilt + 3 floors · 11.9 × 15.1 m flat plate', sqft: '≈ 1,830 sq ft per flat', feats: ['Front (east) facade: terracotta brick-jali with diamond cut-outs, glass balconies, ACP bands', 'Three road-facing shops at +750 with 5 front steps', 'Corner plot: stepped walkway and car ramp from the north road', 'Next: lift up to the 1st-floor flat'], pos: [6.4, 1.4, -10.5], look: [6.4, 7.5, 6.0], outside: true },
  { id: 'entry', pos: [10.7, E, 5.45], look: [8.0, E - 0.5, 4.2] },
  { id: 'living', pos: [5.3, E, 5.3], look: [1.5, E - 0.6, 2.8] },
  { id: 'living', name: 'Dining Area', feats: ['Six-seater dining next to the kitchen', 'Pendant lights over the table', 'Window W (1.2 m) to the front balcony'], pos: [5.3, E, 2.35], look: [7.4, E - 0.6, 4.6] },
  { id: 'kitchen', pos: [8.6, E, 4.25], look: [10.6, E - 0.6, 1.8] },
  { id: 'utility', pos: [10.95, E, 4.3], look: [12.6, E - 0.6, 5.6] },
  { id: 'balcony', pos: [5.3, E, 1.35], look: [3.3, E - 0.5, 0.45] },
  { id: 'devghar', pos: [2.0, E, 2.3], look: [2.0, E - 0.4, 0.5] },
  { id: 'bed2', pos: [5.5, E, 8.7], look: [3.0, E - 0.6, 6.4] },
  { id: 'toil2', pos: [2.48, E, 8.82], look: [1.3, E - 0.8, 10.2] },
  { id: 'powder', pos: [5.4, E, 9.95], look: [3.6, E - 0.7, 9.7] },
  { id: 'walk3', pos: [5.4, E, 10.95], look: [6.4, E - 0.3, 11.8] },
  { id: 'bed3', pos: [4.3, E, 11.2], look: [1.5, E - 0.6, 13.8] },
  { id: 'toil3', pos: [5.25, E, 11.95], look: [5.8, E - 0.8, 14.3] },
  // Was (7.4, 11.0): 7 cm from the open D1 leaf, so the frame was all door.
  { id: 'bed1', pos: [8.1, E, 11.15], look: [10.2, E - 0.6, 13.6] },
  { id: 'walk1', pos: [10.35, E, 14.2], look: [12.3, E - 0.4, 13.8] },
  { id: 'toil1', pos: [11.3, E, 13.55], look: [11.8, E - 0.8, 11.0] },
  { name: 'Ground Floor: Walkway, Parking & Shops', dims: '3 shops 3.45 × 4.20 m · 7.20 m parking', sqft: '', feats: ['Stepped walkway (940 mm treads) from the north road to the lift lobby', 'Two-car parking at +450 behind a 150 × 450 upstand', 'Car ramp from the north road', 'Shops at +750 with a rear door from Shop 3'], pos: [6.6, 2.35, 7.0], look: [11.5, 0.9, 12.5], floor: 0 },
  { name: 'The Whole Residence', dims: 'Stilt + 3 identical flats + terrace', sqft: 'Terrace +13.95 · headroom +17.25', feats: ['Drag to explore the dollhouse', 'Use the floor chips to see each level'], doll: true },
];
function stopInfo(s) {
  const r = s.id ? R(s.id) : null;
  return { name: s.name || r.name, dims: s.dims || r.dims, sqft: s.sqft ?? (r ? `≈ ${area(r)} sq ft` : ''), feats: s.feats || r.features };
}
const stopFloor = (s) => (s.doll ? 'doll' : s.outside ? 'out' : s.floor ?? 1);

// walkable network: corridor points and doorway centres (x, z, floor)
const NODES = {
  lift: [10.25, 6.85, 1], lob: [8.6, 6.75, 1], md: [8.6, 6.02, 1], el: [8.6, 5.35, 1], ent2: [10.4, 5.35, 1],
  kd: [8.6, 4.3, 1], ki: [9.6, 3.3, 1], ko: [10.9, 4.2, 1], ud: [11.22, 4.2, 1], ut: [12.2, 4.95, 1],
  lv0: [7.4, 5.25, 1], lv1: [6.0, 5.25, 1], lv2: [5.3, 5.25, 1], lv3: [5.3, 2.4, 1], sdo: [4.9, 1.82, 1], bal: [5.3, 1.3, 1], dv0: [3.0, 2.3, 1], dv: [2.0, 2.25, 1],
  pdl: [7.2, 5.5, 1], pd: [7.2, 6.02, 1], p1: [7.25, 6.8, 1], p2: [7.25, 8.6, 1], p3: [7.25, 9.85, 1], p4: [5.7, 9.85, 1],
  b2d: [6.58, 8.6, 1], b2: [5.45, 8.65, 1], b2c: [4.2, 8.65, 1], b2t: [2.5, 8.75, 1], t2d: [2.48, 9.17, 1], t2: [2.45, 9.6, 1],
  pwd: [4.78, 10.1, 1], pw: [4.3, 9.95, 1],
  w3d: [5.4, 10.52, 1], w3: [5.4, 11.3, 1], b3a: [4.3, 11.5, 1], b3: [2.8, 12.0, 1], t3d: [5.22, 12.47, 1], t3: [5.6, 13.2, 1],
  b1d: [7.15, 10.52, 1], b1: [7.9, 11.3, 1], b1c: [8.2, 13.7, 1], b1w: [10.3, 14.2, 1], w1d: [10.78, 14.2, 1], w1: [11.4, 13.9, 1], t1d: [11.22, 13.07, 1], t1: [11.3, 12.6, 1],
  g0: [10.25, 6.85, 0], gA: [8.9, 6.85, 0], g1: [8.4, 7.3, 0], g2: [7.6, 7.3, 0],
};
const ADJ = {};
Object.keys(NODES).forEach((k) => (ADJ[k] = []));
('lift-lob lob-md md-el el-ent2 el-kd kd-ki ki-ko ko-ud ud-ut el-lv0 lv0-lv1 lv1-lv2 lv2-lv3 lv3-sdo sdo-bal lv3-dv0 dv0-dv ' +
 'lv0-pdl pdl-pd pd-p1 p1-p2 p2-p3 p3-p4 p2-b2d b2d-b2 b2-b2c b2c-b2t b2t-t2d t2d-t2 p4-pwd pwd-pw ' +
 'p4-w3d w3d-w3 w3-b3a b3a-b3 w3-t3d t3d-t3 p3-b1d b1d-b1 b1-b1c b1c-b1w b1w-w1d w1d-w1 w1-t1d t1d-t1 g0-gA gA-g1 g1-g2').split(' ').forEach((e) => { const [a, b] = e.split('-'); ADJ[a].push(b); ADJ[b].push(a); });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const LIFT = (f) => (f === 0 ? 'g0' : 'lift');
function losClear(a, b, f) {
  const F = lv(f), n = Math.max(1, Math.ceil(dist(a, b) / 0.08));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (blocked(x, z, F)) return false;
  }
  return true;
}
function nearestNode(p, f) {
  const c = Object.keys(NODES).filter((k) => NODES[k][2] === f).sort((a, b) => dist(NODES[a], p) - dist(NODES[b], p));
  return c.find((k) => losClear(p, NODES[k], f)) || c[0];
}
function route(a, b) {
  const D = { [a]: 0 }, prev = {}, Q = new Set(Object.keys(NODES));
  while (Q.size) {
    let u = null; for (const k of Q) if (D[k] != null && (u == null || D[k] < D[u])) u = k;
    if (u == null || u === b) break; Q.delete(u);
    for (const v of ADJ[u]) { const nd = D[u] + dist(NODES[u], NODES[v]); if (D[v] == null || nd < D[v]) { D[v] = nd; prev[v] = u; } }
  }
  const out = [b]; while (out[0] !== a && prev[out[0]]) out.unshift(prev[out[0]]);
  return out;
}
function buildPath(p, q, f) {
  const na = nearestNode(p, f), nb = nearestNode(q, f);
  const pts = [p, ...route(na, nb).map((k) => [NODES[k][0], NODES[k][1]]), q];
  // drop a leading/trailing node when we can walk straight past it
  if (pts.length > 3 && losClear(pts[0], pts[2], f)) pts.splice(1, 1);
  if (pts.length > 3 && losClear(pts[pts.length - 3], pts[pts.length - 1], f)) pts.splice(pts.length - 2, 1);
  return pts.filter((pt, i) => i === 0 || dist(pt, pts[i - 1]) > 0.05);
}

const fadeEl = $('fade');
const qTmp = new THREE.Object3D(); qTmp.rotation.order = 'YXZ';
function setPanel(s, walking) {
  const tr = state.tour, info = stopInfo(s);
  $('tStep').textContent = walking ? `${tr.i + 1} / ${STOPS.length} · walking to…` : `${tr.i + 1} / ${STOPS.length}`;
  $('tName').textContent = info.name; $('tDims').textContent = info.dims; $('tArea').textContent = info.sqft;
  $('tFeat').innerHTML = info.feats.map((f) => `<li>${f}</li>`).join('');
  let narr = document.getElementById('tNarr');
  if (!narr) {
    narr = document.createElement('p');
    narr.id = 'tNarr';
    narr.style.cssText = 'margin:0 0 12px;font-size:14px;line-height:1.45';
    $('tFeat').insertAdjacentElement('afterend', narr);
  }
  narr.textContent = (TOUR_SCRIPT[tr.i] && TOUR_SCRIPT[tr.i].narration) || '';
}
function startTour() {
  if (!state.started) return;
  if (document.pointerLockElement) document.exitPointerLock();
  state.tour = { i: -1, paused: false, dwell: 0, inside: true, phase: 'idle', token: 0 };
  state.view = 'walk'; orbit.enabled = orbitO.enabled = false; activeCam = camera; camera.fov = 62; camera.updateProjectionMatrix();
  document.querySelectorAll('#viewSeg button').forEach((b) => b.classList.remove('on'));
  $('tour').classList.remove('hidden'); $('minimap').classList.remove('hidden'); $('joy').classList.add('hidden'); $('touchCtl').classList.add('hidden'); $('where').classList.add('hidden');
  applyFloorVisibility(); updateHint();
  gotoStop(0);
}
function beginWalk(pts, f, onDone, aim = true) {
  const tr = state.tour;
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  tr.walk = { pts, f, seg: 0, along: 0, yaw: e.y, y: camera.position.y - 1.6, onDone, aim };
  tr.phase = 'walk';
}
function liftTo(f, tok, then) {
  const tr = state.tour; tr.phase = 'fade';
  fadeEl.classList.add('on');
  setTimeout(() => {
    if (!state.tour || state.tour.token !== tok) return;
    const n = NODES[LIFT(f)];
    camera.position.set(n[0], lv(f) + 1.6, n[1]); camera.rotation.set(-0.05, 0, 0); // facing -z, out of the lift door
    elevator.park(f); // the car is there, doors open, as the tour steps out
    showToast(f === 0 ? 'Lift · Stilt floor' : `Lift · ${['', '1st', '2nd', '3rd'][f]} floor`);
    fadeEl.classList.remove('on');
    setTimeout(() => { if (state.tour && state.tour.token === tok) then(); }, 350);
  }, 650);
}
function gotoStop(i) {
  const tr = state.tour; if (!tr) return;
  const prevI = tr.i;
  tr.i = Math.max(0, Math.min(STOPS.length - 1, i)); tr.dwell = 0; tr.token++; tr.walk = null; flight = null;
  const tok = tr.token, s = STOPS[tr.i], from = STOPS[prevI];
  const tf = stopFloor(s);
  setPanel(s, false);
  if (tf === 'doll') {
    tr.inside = false; tr.phase = 'fly'; state.view = 'doll'; state.floor = 1; state.isolate = false; syncFloorChips();
    applyFloorVisibility(); camera.fov = 45; camera.updateProjectionMatrix();
    const f = Math.min(2.2, Math.max(1, 1.2 / (innerWidth / innerHeight)));
    flyTo(new THREE.Vector3(CENTER.x - 20.6 * f, lv(1) + 18 * f, CENTER.z + 16.9 * f), new THREE.Vector3(CENTER.x, lv(1) + 1, CENTER.z), 3, () => { tr.phase = 'dwell'; orbit.enabled = true; orbit.autoRotate = true; orbit.autoRotateSpeed = 0.8; });
    return;
  }
  tr.inside = true; state.view = 'walk'; orbit.enabled = false; orbit.autoRotate = false; applyFloorVisibility();
  camera.fov = 62; camera.updateProjectionMatrix();
  tr.pos = new THREE.Vector3(...s.pos); tr.look = new THREE.Vector3(...s.look);
  const arrive = () => { tr.phase = 'turn'; tr.turnT = 0; tr.q0 = camera.quaternion.clone(); qTmp.position.copy(tr.pos); qTmp.lookAt(tr.look); tr.q1 = qTmp.quaternion.clone(); setPanel(s, false); };
  if (tf === 'out') {
    // Snap. Flying here from a plan or a bedroom camera crosses the interior and reads as a bed.
    flight = null;
    camera.position.copy(tr.pos);
    camera.lookAt(tr.look);
    tr.phase = 'dwell';
    tr.dwell = 0;
    return;
  }
  setPanel(s, true);
  const target = [s.pos[0], s.pos[2]];
  const ff = from ? stopFloor(from) : 'out';
  const walkFromLift = () => beginWalk(buildPath([NODES[LIFT(tf)][0], NODES[LIFT(tf)][1]], target, tf), tf, arrive);
  if (ff === 'out' || ff === 'doll') { liftTo(tf, tok, walkFromLift); return; }
  const here = [camera.position.x, camera.position.z];
  if (ff !== tf) {
    beginWalk(buildPath(here, [NODES[LIFT(ff)][0], NODES[LIFT(ff)][1]], ff), ff, () => liftTo(tf, tok, walkFromLift), false);
    return;
  }
  beginWalk(buildPath(here, target, tf), tf, arrive);
}
function pathPoint(w, extra) {
  let seg = w.seg, along = w.along + extra;
  while (seg < w.pts.length - 1) {
    const L = dist(w.pts[seg], w.pts[seg + 1]);
    if (along <= L) { const t = L ? along / L : 0; return [w.pts[seg][0] + (w.pts[seg + 1][0] - w.pts[seg][0]) * t, w.pts[seg][1] + (w.pts[seg + 1][1] - w.pts[seg][1]) * t]; }
    along -= L; seg++;
  }
  return w.pts[w.pts.length - 1];
}
function stepWalk(dt) {
  const w = state.tour.walk;
  const here = pathPoint(w, 0);
  player.x = here[0]; player.z = here[1]; player.feet = w.y;
  let move = 1.2 * dt;
  while (move > 1e-5 && w.seg < w.pts.length - 1) {
    const a = w.pts[w.seg], b = w.pts[w.seg + 1], L = dist(a, b);
    const rem = L - w.along, step = Math.min(move, rem, 0.08);
    if (!(L > 1e-6)) { w.seg++; w.along = 0; move -= rem; continue; }
    const t = (w.along + step) / L;
    const nx = a[0] + (b[0] - a[0]) * t, nz = a[1] + (b[1] - a[1]) * t;
    const hit = blocked(nx, nz, player.feet), stepped = tryMove(nx, nz);
    if (hit || !stepped) break;
    w.along += step; move -= step;
    if (w.along >= L - 1e-6) { w.seg++; w.along = 0; }
  }
  const p = pathPoint(w, 0); let ah = pathPoint(w, 1.3);
  const end = w.pts[w.pts.length - 1];
  if (ah === end && w.aim && state.tour.look && Math.hypot(end[0] - p[0], end[1] - p[1]) < 1.3) ah = [state.tour.look.x, state.tour.look.z];
  const base = w.f === 0 ? groundHeight(p[0], p[1], w.y) ?? w.y : lv(w.f);
  w.y += (base - w.y) * Math.min(1, dt * 8);
  if (Math.hypot(ah[0] - p[0], ah[1] - p[1]) > 0.05) {
    const want = Math.atan2(-(ah[0] - p[0]), -(ah[1] - p[1]));
    let d = want - w.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    w.yaw += d * Math.min(1, dt * 3.2);
  }
  const bob = Math.sin(performance.now() / 170) * 0.014;
  camera.position.set(p[0], w.y + 1.6 + bob, p[1]);
  camera.rotation.set(-0.07, w.yaw, 0);
  const rn = roomAt(p[0], p[1], w.y);
  if (rn && rn !== lastRoom) { lastRoom = rn; showToast(rn); }
  if (w.seg >= w.pts.length - 1) { const cb = w.onDone; state.tour.walk = null; cb && cb(); }
}
function updateTour(dt) {
  const tr = state.tour; if (!tr) return;
  if (tr.phase === 'fly') { updateFlight(dt); return; }
  if (tr.phase === 'fade' || tr.phase === 'idle') return;
  if (tr.paused) return;
  if (tr.phase === 'walk' && tr.walk) { stepWalk(dt); return; }
  if (tr.phase === 'turn') {
    tr.turnT = Math.min(1, tr.turnT + dt / 1.1);
    camera.position.lerp(tr.pos, Math.min(1, dt * 6));
    camera.quaternion.slerpQuaternions(tr.q0, tr.q1, ease(tr.turnT));
    if (tr.turnT >= 1) { camera.position.copy(tr.pos); tr.phase = 'dwell'; tr.dwell = 0; }
    return;
  }
  if (tr.phase === 'dwell') {
    const s = STOPS[tr.i];
    if (s.doll) { orbit.update(); return; }
    tr.dwell += dt;
    const ph = Math.sin(tr.dwell * 0.35) * 0.16;
    const dir = new THREE.Vector3().subVectors(tr.look, tr.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), ph);
    camera.position.copy(tr.pos); camera.lookAt(tr.pos.clone().add(dir));
    if (tr.dwell > 6) gotoStop(tr.i + 1);
  }
}
function nextStop() {
  const tr = state.tour; if (!tr) return;
  // while walking, "next" skips ahead to the destination
  if (tr.phase === 'walk' && tr.walk) { const w = tr.walk; w.seg = w.pts.length - 2; w.along = dist(w.pts[w.seg], w.pts[w.seg + 1]); return; }
  gotoStop(tr.i + 1);
}
function togglePause() { if (!state.tour) return; state.tour.paused = !state.tour.paused; $('tPause').textContent = state.tour.paused ? '▶' : '⏸'; if (STOPS[state.tour.i].doll) orbit.autoRotate = !state.tour.paused; }
function stopTour() {
  if (!state.tour) return;
  state.tour = null; flight = null; orbit.autoRotate = false; fadeEl.classList.remove('on');
  $('tour').classList.add('hidden'); $('tPause').textContent = '⏸';
}
function exitTour() {
  const wasDoll = state.view === 'doll';
  stopTour();
  if (wasDoll) { setView('doll'); return; }
  const p = camera.position; const h = groundHeight(p.x, p.z, p.y - 1.6);
  if (h != null && !blocked(p.x, p.z, h)) { player.x = p.x; player.z = p.z; player.feet = player.targetFeet = h; const d = new THREE.Vector3(); camera.getWorldDirection(d); player.yaw = Math.atan2(-d.x, -d.z); player.pitch = 0; }
  setView('walk');
}

// ---------- minimap ----------
const mm = $('minimap'), mctx = mm.getContext('2d');
function drawMinimap() {
  if (state.view !== 'walk') return;
  const W = mm.width, H = mm.height, s = Math.min((W - 16) / 14.5, (H - 16) / 17.5), ox = 8 + 1.0 * s, oz = 8 + 0.6 * s;
  mctx.clearRect(0, 0, W, H);
  const P = state.tour ? { x: camera.position.x, z: camera.position.z, yaw: new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y } : player;
  if (!state.tour && playerLevel() !== state.floor) { state.floor = playerLevel(); syncFloorChips(); }
  const k = state.tour ? levelOf(camera.position.y - 1.6) : playerLevel();
  mctx.fillStyle = 'rgba(31,29,26,0.06)'; mctx.fillRect(ox - 1.0 * s, oz - 0.6 * s, 14.4 * s, 17 * s);
  const rect = (x0, x1, z0, z1, f, st) => { mctx.fillStyle = f; mctx.fillRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); if (st) { mctx.strokeStyle = st; mctx.strokeRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); } };
  if (k >= 1 && k <= 3) for (const r of L.ROOMS) rect(r.x[0], r.x[1], r.z[0], r.z[1], r.floor === 'bath' ? '#cfe0e6' : r.floor === 'wood' ? '#e6d4bd' : r.floor === 'balcony' ? '#dcd6cc' : '#f4f1ec', 'rgba(31,29,26,0.35)');
  else if (k === 0) { for (const st of L.GROUND.shops) rect(st.x[0], st.x[1], st.z[0], st.z[1], '#f4f1ec', 'rgba(31,29,26,0.35)'); rect(1.95, 12.65, 8.05, 15.10, 'rgba(160,160,160,0.25)'); rect(-0.95, 7.85, 6.10, 7.90, 'rgba(200,190,170,0.4)'); }
  else rect(0.75, 12.65, 0.23, 15.10, '#e8dfd2', 'rgba(31,29,26,0.35)');
  rect(8.0, 12.5, 6.10, 10.45, '#efe7d6', 'rgba(31,29,26,0.35)');
  const px = ox + P.x * s, pz = oz + P.z * s;
  mctx.fillStyle = '#c45a2a'; mctx.beginPath(); mctx.arc(px, pz, 4, 0, Math.PI * 2); mctx.fill();
  mctx.strokeStyle = '#c45a2a'; mctx.lineWidth = 2; mctx.beginPath(); mctx.moveTo(px, pz); mctx.lineTo(px - Math.sin(P.yaw) * 12, pz - Math.cos(P.yaw) * 12); mctx.stroke(); mctx.lineWidth = 1;
  mctx.fillStyle = '#1f1d1a'; mctx.font = '10px Inter, sans-serif'; mctx.fillText(['Stilt', '1st floor', '2nd floor', '3rd floor', 'Terrace'][k], 8, H - 6);
}

// ---------- ultra post-processing ----------
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 16, distanceFallOff: 1 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 7, rings: 2, samples: 16 });
gtao.blendIntensity = 1.0;
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.55, 1.35);
composer.addPass(bloom);
composer.addPass(new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()));
composer.addPass(new OutputPass());
// Plan view draws through the same chain (for SMAA), without ambient occlusion.
function renderView(dt) {
  if (activeCam !== ortho) { composer.render(dt); return; }
  const ao = gtao.enabled; renderPass.camera = ortho; gtao.enabled = false;
  composer.render(dt);
  renderPass.camera = camera; gtao.enabled = ao;
}

// ---------- graphics quality (Sharp / Balanced / Smooth, automatic by default) ----------
// Laptops with built-in graphics (Intel UHD) and phones start at Balanced. In Auto, if frames get
// slow the picture first drops to 85% then 70% resolution, then to the next preset down; it climbs
// back when there is room, never above the preset it started at.
const gpuName = (() => { try { const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { return ''; } })();
const deviceLevel = QS.has('full') ? 'sharp' : LITE ? 'balanced' : pickStartLevel({ touch: isTouch, gpu: gpuName, memory: navigator.deviceMemory, cores: navigator.hardwareConcurrency });
const gfx = { choice: QS.has('full') || QS.has('lite') ? deviceLevel : nav.graphics, level: deviceLevel, scale: 1, auto: null };
function applyQuality() {
  if (photo) return; // photo mode owns the resolution; exitPhoto calls this again
  const P = PRESETS[gfx.level];
  const pr = pixelRatioFor(gfx.level, gfx.scale, devicePixelRatio);
  if (renderer.getPixelRatio() !== pr) { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
  gtao.enabled = P.ao; bloom.enabled = P.bloom;
  if (sun.shadow.mapSize.x !== P.shadow) {
    sun.shadow.mapSize.set(P.shadow, P.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    renderer.shadowMap.needsUpdate = true;
  }
  syncGraphicsUI();
}
function setGraphics(choice) {
  gfx.choice = choice;
  if (choice === 'auto') { gfx.level = deviceLevel; gfx.scale = 1; gfx.auto = createAutoQuality({ start: deviceLevel }); }
  else { gfx.level = choice; gfx.scale = 1; gfx.auto = null; }
  applyQuality();
}
function syncGraphicsUI() {
  document.querySelectorAll('#gfxSeg button').forEach((b) => b.classList.toggle('on', b.dataset.gfx === gfx.choice));
  const now = `${PRESETS[gfx.level].label}${gfx.scale < 1 ? `, ${Math.round(gfx.scale * 100)}% resolution` : ''}`;
  const el = $('gfxNow'); if (el) el.textContent = gfx.choice === 'auto' ? `Now: ${now}. Lowers itself when the picture would stutter.` : `Fixed at ${now}.`;
}
// Called every frame with the real time since the last one.
function trackQuality(ms) {
  if (!gfx.auto || photo || shotOn || document.hidden) return;
  const r = gfx.auto.sample(ms);
  if (r) { gfx.level = r.level; gfx.scale = r.scale; applyQuality(); }
}
document.querySelectorAll('#gfxSeg button').forEach((b) => (b.onclick = () => { nav.graphics = b.dataset.gfx; saveNav(nav); setGraphics(b.dataset.gfx); }));
document.addEventListener('visibilitychange', () => gfx.auto && gfx.auto.reset());

// ---------- photoreal mode (GPU path tracer) ----------
let PT = null, photo = null, photoQuad = null, photoFlat = null, alphaQuad = null, bvhWorkerPromise = null, photoBuild = null;
let bvhDeserializeMs = 0, bvhApplyMs = 0, bvhTris = 0, bvhMode = '';
const PHOTO_PREVIEW_SCALE = 0.42;
const PHOTO_STILL_SEC = 0.45;
const photoCamPos = new THREE.Vector3();
const photoCamQuat = new THREE.Quaternion();
const photoCamProj = new THREE.Matrix4();
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
// three r160 predates scene.environmentRotation / backgroundRotation, which the path tracer reads
if (!('environmentRotation' in THREE.Scene.prototype)) { THREE.Scene.prototype.environmentRotation = new THREE.Euler(); THREE.Scene.prototype.backgroundRotation = new THREE.Euler(); }

// Linear HDR equirect. Pixel y=0 is the bottom row (DataTexture flipY is false), matching equirectUvToDirection.
function skyEquirect() {
  const W = 1024, H = 512, data = new Float32Array(W * H * 4);
  const top = skyU.top.value, hor = skyU.hor.value, ground = new THREE.Color('#3f4a30'), sunDir = skyU.sunDir.value, sunCol = skyU.sunCol.value, c = new THREE.Color();
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const phi = (1 - v) * Math.PI;
    const dirY = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    if (dirY >= 0) c.copy(hor).lerp(top, Math.pow(dirY, 0.55));
    else c.copy(hor).lerp(ground, Math.min(1, -dirY * 5));
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W - 0.5;
      const theta = u * Math.PI * 2;
      const dx = sinPhi * Math.cos(theta), dz = sinPhi * Math.sin(theta);
      const sun = Math.max(dx * sunDir.x + dirY * sunDir.y + dz * sunDir.z, 0);
      const disk = Math.pow(sun, 180) * 8 + Math.pow(sun, 8) * 0.22;
      const i = (y * W + x) * 4;
      data[i] = c.r * 2.6 + sunCol.r * disk;
      data[i + 1] = c.g * 2.6 + sunCol.g * disk;
      data[i + 2] = c.b * 2.6 + sunCol.b * disk;
      data[i + 3] = 1;
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

const PT_COLOR_MAPS = new Set(['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap', 'iridescenceMap']);
const PT_DATA_MAPS = new Set(['alphaMap', 'aoMap', 'bumpMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'iridescenceThicknessMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularIntensityMap', 'thicknessMap', 'transmissionMap']);
function preparePathTracerMaterials(root) {
  const texSaved = [];
  const matSaved = [];
  const seenTex = new Set(), seenMat = new Set();
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      const keys = PT_COLOR_MAPS.size ? [...PT_COLOR_MAPS, ...PT_DATA_MAPS] : [];
      for (const k of keys) {
        const t = m[k];
        if (!t || !t.isTexture || seenTex.has(t) || t.isRenderTargetTexture) continue;
        seenTex.add(t);
        const saved = { t, colorSpace: t.colorSpace, minFilter: t.minFilter, magFilter: t.magFilter, generateMipmaps: t.generateMipmaps, anisotropy: t.anisotropy };
        let changed = false;
        const want = PT_COLOR_MAPS.has(k) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        // Atlas copy samples the GPU texture. sRGB albedo must stay sRGB so the sampler returns linear;
        // normal/roughness/metalness must stay linear or the path tracer tints and bends them.
        if (t.type === THREE.UnsignedByteType && t.colorSpace !== want) { t.colorSpace = want; changed = true; }
        // Mipmaps on NPOT canvas maps (shutters, jali) sample as flat colour inside the atlas.
        if (t.minFilter !== THREE.LinearFilter || t.magFilter !== THREE.LinearFilter || t.generateMipmaps || t.anisotropy !== 1) {
          t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 1; changed = true;
        }
        if (changed) { t.needsUpdate = true; texSaved.push(saved); }
      }
      if (m.vertexColors && !(o.geometry && o.geometry.getAttribute('color'))) {
        matSaved.push([m, m.vertexColors]);
        m.vertexColors = false;
      }
    }
  });
  return () => {
    for (const s of texSaved) {
      s.t.colorSpace = s.colorSpace; s.t.minFilter = s.minFilter; s.t.magFilter = s.magFilter;
      s.t.generateMipmaps = s.generateMipmaps; s.t.anisotropy = s.anisotropy; s.t.needsUpdate = true;
    }
    for (const [m, v] of matSaved) m.vertexColors = v;
  };
}

// BVH build is the multi-second stall. Run it in a worker; the page import map is not visible there,
// so the worker is a classic blob with the UMD builds inlined (the .cjs file is not served as script).
function createPathBvhWorker() {
  if (!bvhWorkerPromise) bvhWorkerPromise = (async () => {
    const [threeSrc, bvhSrc] = await Promise.all([
      fetch('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js').then((r) => r.text()),
      fetch('https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.8/build/index.umd.cjs').then((r) => r.text()),
    ]);
    const boot = `
      var lastP = 0;
      self.onmessage = function (ev) {
        var id = ev.data && ev.data.id;
        try {
          var d = ev.data;
          var geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
          if (d.index) geo.setIndex(new THREE.BufferAttribute(d.index, 1));
          var opts = d.options || {};
          opts.onProgress = function (v) {
            var now = Date.now();
            if (now - lastP > 40 || v >= 1) { lastP = now; self.postMessage({ id: id, progress: v }); }
          };
          var bvh = new MeshBVHLib.MeshBVH(geo, opts);
          var data = MeshBVHLib.MeshBVH.serialize(bvh, { cloneBuffers: false });
          var transfer = data.roots.slice();
          if (data.indirectBuffer) transfer.push(data.indirectBuffer.buffer);
          self.postMessage({ id: id, roots: data.roots, index: data.index, indirectBuffer: data.indirectBuffer || null }, transfer);
        } catch (err) {
          self.postMessage({ id: id, error: String(err && err.stack || err) });
        }
      };
    `;
    const blob = new Blob([threeSrc, '\n;\n', bvhSrc, '\n;\n', boot], { type: 'text/javascript' });
    const worker = new Worker(URL.createObjectURL(blob));
    let pending = null;
    let job = 0;
    worker.onmessage = (ev) => {
      if (!pending || !ev.data || ev.data.id !== pending.id) return;
      if (ev.data.progress != null) { pending.onProgress && pending.onProgress(ev.data.progress); return; }
      const { resolve, reject, geometry } = pending;
      pending = null;
      if (ev.data.error) reject(new Error(ev.data.error));
      else {
        try {
          const t0 = performance.now();
          const bvh = MeshBVH.deserialize(ev.data, geometry, { setIndex: true });
          const t1 = performance.now();
          bvhMode = 'worker';
          bvhDeserializeMs = t1 - t0;
          resolve(bvh);
          bvhApplyMs = performance.now() - t1;
        } catch (err) { reject(err); }
      }
    };
    worker.onerror = (err) => { if (pending) { pending.reject(err); pending = null; } };
    return {
      generate(geometry, options = {}) {
        const { onProgress, ...rest } = options;
        const position = geometry.attributes.position.array.slice();
        const indexAttr = geometry.getIndex();
        const index = indexAttr ? indexAttr.array.slice() : null;
        bvhTris = index ? index.length / 3 : position.length / 9;
        const id = ++job;
        if (pending) pending.reject(Object.assign(new Error('superseded'), { superseded: true }));
        return new Promise((resolve, reject) => {
          pending = { id, resolve, reject, onProgress, geometry };
          const transfer = [position.buffer];
          if (index) transfer.push(index.buffer);
          try { worker.postMessage({ id, position, index, options: rest }, transfer); }
          catch (err) { if (pending && pending.id === id) pending = null; reject(err); }
        }).catch((err) => {
          if (err && err.superseded) throw err;
          console.warn('BVH worker failed; building on the main thread', err);
          bvhMode = 'fallback';
          const t0 = performance.now();
          const bvh = new MeshBVH(geometry, options);
          bvhDeserializeMs = performance.now() - t0;
          return bvh;
        });
      },
    };
  })();
  return bvhWorkerPromise;
}

function flattenAlpha(target, r) {
  const w = target.width, h = target.height;
  if (!photoFlat || photoFlat.width !== w || photoFlat.height !== h) {
    if (photoFlat) photoFlat.dispose();
    photoFlat = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.FloatType, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false,
    });
    photoFlat.texture.colorSpace = THREE.LinearSRGBColorSpace;
  }
  alphaQuad.material.uniforms.map.value = target.texture;
  r.setRenderTarget(photoFlat);
  alphaQuad.render(r);
  r.setRenderTarget(null);
  return photoFlat.texture;
}
function installPhotoPresent() {
  if (alphaQuad) return;
  alphaQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { map: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }',
  }));
  // DenoiseMaterial multiplies rgb by the accumulation alpha, which is a blend weight, not coverage.
  // Flatten alpha to 1 first or settled frames go dark and muddy.
  PT.renderToCanvasCallback = (target, r, quad) => {
    const n = PT.samples;
    const full = n >= 1 && Math.abs(n - Math.round(n)) < 1e-3;
    const now = performance.now();
    const denoise = photoQuad && photo && !photo.moving && !photo.saving && photo.quality === 'full' && full && quad.material.opacity >= 1 && now - photo.lastDenoise > 220;
    if (denoise) {
      const m = photoQuad.material;
      m.map = flattenAlpha(target, r);
      m.sigma = n < 24 ? 2.4 : n < 80 ? 1.7 : 1.25;
      m.threshold = 0.07; m.kSigma = 1;
      const ac = r.autoClear; r.autoClear = false; photoQuad.render(r); r.autoClear = ac;
      photo.lastDenoise = now;
      return;
    }
    const ac = r.autoClear; r.autoClear = false; quad.render(r); r.autoClear = ac;
  };
}
function presentDenoisedStill() {
  if (!photoQuad || !PT || window.__noDenoise) return;
  const n = PT.samples;
  const m = photoQuad.material;
  m.map = flattenAlpha(PT.target, renderer);
  m.sigma = n >= 200 ? 1.15 : n >= 40 ? 1.55 : 2.1;
  m.threshold = 0.06; m.kSigma = 1;
  renderer.setRenderTarget(null);
  photoQuad.render(renderer);
}
function applyPhotoQuality(mode) {
  photo.quality = mode;
  photo.moving = mode !== 'full';
  if (mode === 'preview') {
    PT.dynamicLowRes = false;
    PT.renderScale = PHOTO_PREVIEW_SCALE;
    PT.tiles.set(2, 2);
    PT.bounces = 3;
    PT.minSamples = 1;
    PT.fadeDuration = 0;
  } else {
    PT.dynamicLowRes = true;
    PT.lowResScale = 0.28;
    PT.renderScale = 1;
    PT.tiles.set(4, 4);
    PT.bounces = 5;
    PT.minSamples = 1;
    PT.fadeDuration = 180;
  }
  PT.pausePathTracing = false;
  PT.updateCamera();
}
function snapshotPhotoCam() {
  photoCamPos.copy(camera.position);
  photoCamQuat.copy(camera.quaternion);
  photoCamProj.copy(camera.projectionMatrix);
}
function photoCameraMoved() {
  const dp = camera.position.distanceTo(photoCamPos);
  const dot = Math.abs(camera.quaternion.dot(photoCamQuat));
  return dp > 0.004 || dot < 0.99999 || !photoCamProj.equals(camera.projectionMatrix);
}
function renderPhotoBudget(maxTiles, budgetMs) {
  const t0 = performance.now();
  let n = 0;
  do { PT.renderSample(); n++; }
  while (n < maxTiles && performance.now() - t0 < budgetMs && !PT.isCompiling);
}
function stepPhoto(dt) {
  if (updateFlight(dt)) photo.dirty = true;
  else if (state.view === 'doll' && orbit.enabled) orbit.update();
  camera.updateMatrixWorld();
  if (photoCameraMoved()) { photo.dirty = true; photo.still = 0; }
  else if (!photo.dirty) photo.still += dt;
  const previewDone = photo.quality === 'preview' && PT.samples >= 1;
  if (photo.dirty && (photo.quality !== 'preview' || previewDone)) {
    photo.dirty = false;
    photo.still = 0;
    applyPhotoQuality('preview');
    snapshotPhotoCam();
  } else if (!photo.dirty && photo.quality === 'preview' && previewDone && photo.still >= PHOTO_STILL_SEC) {
    applyPhotoQuality('full');
    snapshotPhotoCam();
  }
  renderPhotoBudget(photo.quality === 'preview' ? 2 : 1, 12);
  if (++photo.tick % 8 === 0) {
    const label = photo.quality === 'full' ? 'Full quality' : 'Preview';
    $('phStatus').textContent = `Photoreal ${label} · ${PT.samples.toFixed(1)} samples`;
  }
}
function readDrawingPNG() {
  const gl = renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  const pixels = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(w, h);
  const row = w * 4;
  for (let y = 0; y < h; y++) img.data.set(pixels.subarray((h - 1 - y) * row, (h - y) * row), y * row);
  ctx.putImageData(img, 0, 0);
  let differ = 0, seen = 0;
  const step = Math.max(1, Math.floor(Math.min(w, h) / 48));
  for (let y = step; y < h - step; y += step) {
    for (let x = step; x < w - step; x += step) {
      const i = (y * w + x) * 4, j = i + 4;
      if (Math.abs(img.data[i] - img.data[j]) + Math.abs(img.data[i + 1] - img.data[j + 1]) + Math.abs(img.data[i + 2] - img.data[j + 2]) > 6) differ++;
      seen++;
    }
  }
  return { canvas, width: w, height: h, neighborDiff: seen ? differ / seen : 0 };
}

const PHOTO_OUTDOORS = new Set(['Stilt Parking', 'Entrance Walkway', 'Forecourt', 'Main Road', 'Terrace']);
function photoIndoors() {
  if (state.view === 'doll') return false;
  const name = roomAt(camera.position.x, camera.position.z, camera.position.y - 1.6);
  if (!name || PHOTO_OUTDOORS.has(name)) return false;
  return camera.position.x > 0.75 && camera.position.x < 12.65 && camera.position.z > 0.23 && camera.position.z < 15.1;
}
function clearPhotoLights() {
  for (const p of photoLights) scene.remove(p);
  photoLights.length = 0;
}
function syncPhotoLights() {
  clearPhotoLights();
  if (!photo) return;
  const feet = camera.position.y - 1.6;
  const k = state.view === 'doll' ? (state.floor === 'all' ? null : state.floor) : levelOf(feet);
  const on = lampsOn || photo.lamps;
  // The eight pooled lights only cover the nearest fixtures. Emissive discs are not sampled.
  // One real point light per lamp on this floor is what the tracer can hit.
  POOL.forEach((p) => { p.intensity = 0; });
  if (!on) return;
  for (const l of allLamps) {
    if (k != null && l.level !== k) continue;
    const p = new THREE.PointLight(l.color || '#ffd9a8', l.type === 'lamp' ? 10 : l.type === 'pendant' ? 18 : 22, l.type === 'lamp' ? 4 : 7, 2);
    p.position.set(l.x, l.y - 0.05, l.z);
    p.castShadow = false;
    scene.add(p);
    photoLights.push(p);
  }
}
function applyPhotoExposure() {
  if (!photo) return;
  const inside = photoIndoors();
  photo.inside = inside;
  renderer.toneMappingExposure = (lampsOn && !inside) ? 1.4 : inside ? 2.2 : 1.0;
  if (inside) {
    photo.lamps = true;
    lampMats.forEach((mm) => { if (!(mm.map && mm.emissiveMap)) mm.emissiveIntensity = 6; });
  }
}
function syncPhotoTime() {
  if (!photo || !photo.ready || photo.saving || !PT) return;
  const eq = skyEquirect();
  if (photo.eq) photo.eq.dispose();
  photo.eq = eq;
  scene.environment = eq;
  scene.background = eq;
  if (photo.jaaliEm != null) M.jaali().emissiveIntensity = 0;
  applyPhotoExposure();
  syncPhotoLights();
  PT.updateEnvironment();
  PT.updateLights();
  PT.updateMaterials();
}
async function enterPhoto() {
  if (!state.started || photo) return;
  if (photoBuild) { try { await photoBuild; } catch (e) { /* previous build */ } }
  if (!state.started || photo) return;
  if (state.tour && !state.tour.paused) togglePause();
  if (state.view === 'plan') setView('doll');
  if (photo) return;
  const session = photo = {
    pending: true, tick: 0, quality: 'preview', moving: true, dirty: false, still: 0, lastDenoise: 0,
  };
  if (document.pointerLockElement) document.exitPointerLock();
  $('photo').classList.remove('hidden');
  $('phStatus').textContent = 'Preparing photoreal renderer…';
  $('labels').style.display = 'none';
  await nextFrame();
  if (photo !== session) return;
  let mod;
  const importT0 = performance.now();
  try { mod = await import('three-gpu-pathtracer'); }
  catch (e) {
    console.error(e);
    if (photo === session) { $('phStatus').textContent = 'Could not load the path tracer (needs internet).'; exitPhoto(); }
    return;
  }
  if (photo !== session) return;
  const importMs = performance.now() - importT0;
  Object.assign(session, {
    env: scene.environment, bg: scene.background, exposure: renderer.toneMappingExposure,
    pixelRatio: renderer.getPixelRatio(), envIntensity: scene.environmentIntensity, blur: scene.backgroundBlurriness,
    importMs,
  });
  sky.visible = false;
  const skyT0 = performance.now();
  const eq = skyEquirect();
  session.skyMs = performance.now() - skyT0;
  session.eq = eq;
  scene.environment = eq; scene.background = eq;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 1;
  if ('backgroundBlurriness' in scene) scene.backgroundBlurriness = 0;
  if (!PT) {
    let worker;
    const workerT0 = performance.now();
    try { worker = await createPathBvhWorker(); }
    catch (e) { console.error(e); if (photo === session) { showToast('Could not start the lighting worker'); exitPhoto(); } return; }
    if (photo !== session) return;
    session.workerMs = performance.now() - workerT0;
    const ctorT0 = performance.now();
    PT = new mod.WebGLPathTracer(renderer);
    session.ctorMs = performance.now() - ctorT0;
    PT.transmissiveBounces = 3; PT.filterGlossyFactor = 0.35; PT.multipleImportanceSampling = true;
    PT.minSamples = 1; PT.renderDelay = 0; PT.rasterizeScene = false;
    PT.setBVHWorker(worker);
  }
  if (!photoQuad && !window.__noDenoise) {
    photoQuad = new FullScreenQuad(new mod.DenoiseMaterial({ map: null, blending: THREE.NoBlending, premultipliedAlpha: renderer.getContextAttributes().premultipliedAlpha }));
  }
  installPhotoPresent();
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  applyPhotoQuality('preview');
  applyPhotoExposure();
  syncPhotoLights();
  session.glass = [M.glass()].map((g) => ({ g, t: g.transparent, o: g.opacity, tr: g.transmission, r: g.roughness, dw: g.depthWrite, th: g.thickness }));
  // thickness 0 is this path tracer's thin-film test. 0.01 traces the pane as a #cfe3ea volume.
  M.glass().transmission = 1; M.glass().opacity = 1; M.glass().transparent = false; M.glass().roughness = 0; M.glass().ior = 1.5; M.glass().thickness = 0; M.glass().attenuationDistance = Infinity;
  const jaali = M.jaali();
  session.jaaliEm = jaali.emissiveIntensity;
  jaali.emissiveIntensity = 0;
  photo.restore = preparePathTracerMaterials(scene);
  const k = state.view === 'doll' ? floorTop() : levelOf(camera.position.y - 1.6);
  house.levels.forEach((g, n) => { if (state.view !== 'doll') g.visible = n === k || n === k + 1; });
  FURN.groups.forEach((g) => (g.visible = g.parent === house.levels[k] || (k === 0 && g.parent === house.levels[0])));
  house.site.traverse((o) => { if (o.isMesh && o.geometry.attributes.position.count > 2000) o.visible = false; });
  if (site && site.group) { session.siteVisible = site.group.visible; site.group.visible = false; }
  $('phStatus').textContent = 'Preparing geometry…';
  await nextFrame();
  if (photo !== session) return;
  const token = session;
  photoBuild = (async () => {
    const t0 = performance.now();
    const built = PT.setSceneAsync(scene, camera, { onProgress: (v) => { if (photo === token) $('phStatus').textContent = `Building lighting… ${Math.round(v * 100)}%`; } });
    if (photo === token) photo.prepBlockMs = performance.now() - t0;
    const waitT0 = performance.now();
    await built;
    if (photo === token) photo.awaitMs = performance.now() - waitT0;
  })();
  try { await photoBuild; }
  catch (e) { console.error(e); if (photo === token) { $('phStatus').textContent = 'Path tracer failed: ' + (e.message || e); exitPhoto(); } return; }
  finally { photoBuild = null; }
  if (photo !== token) return;
  photo.bvhDeserializeMs = bvhDeserializeMs;
  photo.bvhApplyMs = bvhApplyMs;
  photo.bvhTris = bvhTris;
  photo.bvhMode = bvhMode;
  snapshotPhotoCam();
  photo.ready = true;
  photo.still = 0;
  $('phStatus').textContent = 'Photoreal preview · refining…';
}
function exitPhoto() {
  if (!photo) { $('photo').classList.add('hidden'); return; }
  const leaving = photo;
  photo = null;
  clearPhotoLights();
  if (leaving.siteVisible != null && site && site.group) site.group.visible = leaving.siteVisible;
  if (leaving.eq) leaving.eq.dispose();
  if (leaving.jaaliEm != null) M.jaali().emissiveIntensity = leaving.jaaliEm;
  if (leaving.restore) leaving.restore();
  if (leaving.env) {
    scene.environment = leaving.env; scene.background = leaving.bg; sky.visible = true;
    if ('environmentIntensity' in scene && leaving.envIntensity != null) scene.environmentIntensity = leaving.envIntensity;
    if ('backgroundBlurriness' in scene && leaving.blur != null) scene.backgroundBlurriness = leaving.blur;
  }
  if (leaving.exposure) renderer.toneMappingExposure = leaving.exposure;
  const hadLamps = leaving.lamps;
  (leaving.glass || []).forEach((s) => {
    s.g.transparent = s.t; s.g.opacity = s.o; if ('transmission' in s.g) s.g.transmission = s.tr;
    s.g.roughness = s.r; s.g.depthWrite = s.dw; if ('thickness' in s.g) s.g.thickness = s.th; s.g.needsUpdate = true;
  });
  if (leaving.pixelRatio) renderer.setPixelRatio(leaving.pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  applyQuality();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (hadLamps) setTime(state.time);
  else assignPool(true);
  renderer.setRenderTarget(null);
  $('photo').classList.add('hidden');
  $('labels').style.display = state.view === 'plan' && !state.tour ? '' : 'none';
  FURN.groups.forEach((g) => (g.visible = true));
  house.site.traverse((o) => (o.visible = true));
  applyFloorVisibility();
  renderer.shadowMap.needsUpdate = true;
}
async function save4K(opts) {
  const options = opts && typeof opts === 'object' && ('samples' in opts || 'download' in opts) ? opts : {};
  if (!photo || !photo.ready || photo.saving) return null;
  photo.saving = true;
  const target = Math.max(1, options.samples || parseInt($('phSamples').value, 10) || 500);
  const w = 3840, h = 2160, oldAspect = camera.aspect;
  const live = { scale: PT.renderScale, tx: PT.tiles.x, ty: PT.tiles.y, bounces: PT.bounces, low: PT.dynamicLowRes, lowScale: PT.lowResScale, fade: PT.fadeDuration, quality: photo.quality };
  let shot = null;
  try {
    const maxTex = renderer.capabilities.maxTextureSize || 0;
    if (maxTex && maxTex < w) {
      $('phStatus').textContent = `This GPU cannot render ${w}×${h} (max texture ${maxTex}).`;
      return null;
    }
    PT.dynamicLowRes = false;
    PT.renderScale = 1;
    PT.bounces = 4;
    PT.tiles.set(8, 8);
    PT.fadeDuration = 0;
    PT.minSamples = 1;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    PT.updateCamera();
    $('phStatus').textContent = `Rendering ${w} × ${h} · 0 / ${target} samples`;
    await nextFrame();
    let idle = 0;
    while (photo && PT.samples < target) {
      const before = PT.samples;
      // Several tiles per frame when the GPU returns quickly. One tile is 1/64 of an image,
      // so a single tile per frame never reaches High · 500.
      renderPhotoBudget(8, 16);
      if (PT.samples <= before) idle++; else idle = 0;
      if (idle > 120 && !PT.isCompiling) throw new Error('Path tracer made no progress');
      $('phStatus').textContent = `Rendering ${w} × ${h} · ${PT.samples.toFixed(2)} / ${target} samples`;
      await nextFrame();
    }
    if (photo && PT.target && PT.target.width === w && PT.target.height === h && PT.samples >= Math.min(target, 8) && !window.__noDenoise) presentDenoisedStill();
    if (photo) {
      shot = readDrawingPNG();
      shot.targetWidth = PT.target.width;
      shot.targetHeight = PT.target.height;
      shot.samples = PT.samples;
      shot.renderScale = PT.renderScale;
      const real = shot.width === w && shot.height === h && shot.targetWidth === w && shot.targetHeight === h;
      const blob = real ? await new Promise((resolve) => shot.canvas.toBlob(resolve, 'image/png')) : null;
      let pngW = 0, pngH = 0, sigOk = false;
      if (blob) {
        const header = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
        sigOk = header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71;
        pngW = (header[16] << 24) | (header[17] << 16) | (header[18] << 8) | header[19];
        pngH = (header[20] << 24) | (header[21] << 16) | (header[22] << 8) | header[23];
        shot.bytes = blob.size;
      }
      shot.pngWidth = pngW; shot.pngHeight = pngH;
      shot.ok = real && sigOk && pngW === w && pngH === h;
      if (!shot.ok) $('phStatus').textContent = `Save buffer is ${shot.targetWidth}×${shot.targetHeight}, PNG ${pngW}×${pngH}.`;
      else if (options.download !== false) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.download = `kukade-residency-4k-${Date.now()}.png`;
        a.href = url; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        $('phStatus').textContent = `Saved ${w} × ${h} PNG · ${Math.floor(PT.samples)} samples.`;
      } else $('phStatus').textContent = `Rendered ${w} × ${h} PNG · ${PT.samples.toFixed(1)} samples.`;
      photo.export = { ok: shot.ok, width: shot.width, height: shot.height, targetWidth: shot.targetWidth, targetHeight: shot.targetHeight, pngWidth: pngW, pngHeight: pngH, samples: shot.samples, neighborDiff: shot.neighborDiff, bytes: shot.bytes || 0 };
    }
  } catch (e) {
    console.error(e);
    if (photo) $('phStatus').textContent = '4K save failed: ' + (e.message || e);
    shot = shot || { ok: false, width: 0, height: 0, targetWidth: 0, targetHeight: 0, samples: PT ? PT.samples : 0, neighborDiff: 0 };
  } finally {
    if (photo) {
      renderer.setPixelRatio(1);
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = oldAspect;
      camera.updateProjectionMatrix();
      PT.dynamicLowRes = live.low;
      PT.lowResScale = live.lowScale;
      PT.renderScale = live.scale;
      PT.tiles.set(live.tx, live.ty);
      PT.bounces = live.bounces;
      PT.fadeDuration = live.fade;
      photo.quality = live.quality;
      photo.moving = live.quality !== 'full';
      photo.saving = false;
      photo.dirty = false;
      photo.still = live.quality === 'full' ? PHOTO_STILL_SEC : 0;
      PT.updateCamera();
      snapshotPhotoCam();
      if (shot && shot.ok && options.download !== false) $('phStatus').textContent = 'Saved 4K image. Still refining the live view…';
    } else {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    }
  }
  if (!shot) return null;
  return { ok: !!shot.ok, width: shot.width, height: shot.height, targetWidth: shot.targetWidth, targetHeight: shot.targetHeight, pngWidth: shot.pngWidth || 0, pngHeight: shot.pngHeight || 0, samples: shot.samples, neighborDiff: shot.neighborDiff, bytes: shot.bytes || 0 };
}

// ---------- UI wiring ----------
$('btnPhoto').onclick = enterPhoto;
$('phExit').onclick = exitPhoto;
$('phSave').onclick = save4K;
function syncFloorChips() { document.querySelectorAll('#floorChips button').forEach((b) => b.classList.toggle('on', String(b.dataset.f) === String(state.floor))); $('isolate').checked = state.isolate; }
document.querySelectorAll('#viewSeg button').forEach((b) => (b.onclick = () => setView(b.dataset.view)));
document.querySelectorAll('#themeSeg button').forEach((b) => (b.onclick = async () => {
  if (state.theme === b.dataset.theme) return;
  if (photo) exitPhoto();
  state.theme = b.dataset.theme;
  document.querySelectorAll('#themeSeg button').forEach((x) => x.classList.toggle('on', x === b));
  applyTheme(L.THEMES[state.theme]);
  await loadFurniture(); applyFloorVisibility();
  showToast(L.THEMES[state.theme].name);
}));
$('time').oninput = (e) => { if (photo) exitPhoto(); setTime(parseFloat(e.target.value), true); };
$('time').onchange = (e) => setTime(parseFloat(e.target.value)); // let go of the slider: exact sky and shadows
document.querySelectorAll('#timeChips button').forEach((b) => (b.onclick = () => { $('time').value = b.dataset.t; setTime(parseFloat(b.dataset.t)); syncPhotoTime(); }));
document.querySelectorAll('#floorChips button').forEach((b) => (b.onclick = () => {
  const f = b.dataset.f === 'all' ? 'all' : parseInt(b.dataset.f, 10);
  state.floor = f; syncFloorChips();
  if (state.view === 'walk' && !state.tour) {
    // jump the walker to that floor's lobby
    const n = f === 'all' ? 1 : f;
    if (n === 0) {
      const feet = groundHeight(10.25, 6.85, 0.75) ?? 0.75;
      Object.assign(player, { x: 10.25, z: 6.85, feet, targetFeet: feet, yaw: Math.PI / 2, pitch: 0, vx: 0, vz: 0 });
    } else Object.assign(player, { x: 10.25, z: 6.85, feet: lv(n), targetFeet: lv(n), yaw: Math.PI / 2, pitch: 0 });
    if (n === 4) Object.assign(player, { x: 8.75, z: 5.2, feet: lv(4), targetFeet: lv(4), yaw: 0, pitch: 0 });
  }
  if (state.view === 'doll') setDollCam();
  if (state.view === 'plan') { if (f === 'all') { state.floor = 1; syncFloorChips(); } setPlanCam(); }
  applyFloorVisibility();
}));
$('isolate').onchange = (e) => { state.isolate = e.target.checked; applyFloorVisibility(); };
$('btnTour').onclick = () => (state.tour ? exitTour() : startTour());
$('tPrev').onclick = () => gotoStop(state.tour.i - 1);
$('tNext').onclick = nextStop;
$('tPause').onclick = togglePause;
$('tExit').onclick = exitTour;
$('btnReset').onclick = () => {
  if (state.tour) exitTour();
  if (state.view === 'walk') resetPlayer();
  if (state.view === 'doll') setDollCam();
  if (state.view === 'plan') setPlanCam();
};
// walking settings
let syncNavUI = function () {
  $('navSpeed').value = nav.speed; $('navSpeedLbl').textContent = nav.speed.toFixed(1) + '×';
  $('navSens').value = nav.sensitivity; $('navSensLbl').textContent = nav.sensitivity.toFixed(2).replace(/0$/, '') + '×';
  $('navBob').checked = nav.headBob;
  $('liftSound').checked = nav.liftSound;
  $('navPad').checked = padOn();
  $('showFamily').checked = nav.family;
};
$('navSpeed').oninput = (e) => { nav.speed = parseFloat(e.target.value); saveNav(nav); syncNavUI(); };
$('navSens').oninput = (e) => { nav.sensitivity = parseFloat(e.target.value); saveNav(nav); syncNavUI(); };
$('navBob').onchange = (e) => { nav.headBob = e.target.checked; saveNav(nav); };
$('showFamily').onchange = (e) => { nav.family = e.target.checked; saveNav(nav); family.setEnabled(nav.family); if (!nav.family) closeTalk(); };
$('navPad').onchange = (e) => { nav.pad = e.target.checked; saveNav(nav); syncPad(); };
$('liftSound').onchange = (e) => { nav.liftSound = e.target.checked; saveNav(nav); elevator.setSound(nav.liftSound); };

// ---------- control panel (Phase L): tabs ----------
let curTab = 'scene';
function showTab(t) {
  curTab = t;
  document.querySelectorAll('#ptabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
  document.querySelectorAll('#panel .ptab').forEach((s) => s.classList.toggle('hidden', s.dataset.tab !== t));
  if (t === 'family') renderFamilyList();
  if (t === 'rooms') renderRoomList();
  if (t === 'lift') syncLiftTab(true);
}
document.querySelectorAll('#ptabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
// Weather
document.querySelectorAll('#weatherChips button').forEach((b) => (b.onclick = () => { setWeather(b.dataset.w); showToast(b.textContent); }));
// Lift tab: call to any floor, live status
document.querySelectorAll('#liftCallChips button').forEach((b) => (b.onclick = () => { elevator.unlockAudio(); const f = +b.dataset.call; elevator.call(f); showToast(`Lift called to ${FLOOR_NAMES[f]}`); }));
let liftTabTxt = '';
function syncLiftTab(force) {
  if (curTab !== 'lift' && !force) return;
  const st = elevator.status();
  const txt = `${st.shown} · ${st.state === 'MOVING' ? (st.dir > 0 ? 'going up' : 'going down') : st.door > 0.05 ? 'doors open' : 'waiting'}`;
  if (txt !== liftTabTxt) { liftTabTxt = txt; $('liftStat').textContent = txt; }
  document.querySelectorAll('#liftCallChips button').forEach((b) => b.classList.toggle('on', st.queue.includes(+b.dataset.call) || st.target === +b.dataset.call));
}
// Family tab
function renderFamilyList() {
  const ul = $('familyList'); ul.innerHTML = '';
  for (const p of family.people.filter((p) => !p.self)) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${p.role} <small>${FLOOR_NAMES[p.floor]} · ${p.place}</small></span>`;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Go to';
    b.onclick = () => goToPerson(p); li.appendChild(b); ul.appendChild(li);
  }
}
// Stand 1.3 m in front of someone, facing them, ready to press E.
function goToPerson(p) {
  const [x, z] = family.where(p), f = Math.hypot(...p.face);
  for (const d of [1.3, 1.6, 1.0, 1.9]) for (const a of [0, 0.5, -0.5, 1, -1]) {
    const fx = (p.face[0] * Math.cos(a) - p.face[1] * Math.sin(a)) / f, fz = (p.face[0] * Math.sin(a) + p.face[1] * Math.cos(a)) / f;
    const px = x + fx * d, pz = z + fz * d;
    if (blocked(px, pz, p.y) || Math.abs((groundHeight(px, pz, p.y) ?? -9) - p.y) > 0.05) continue;
    if (state.view !== 'walk' || state.tour) setView('walk');
    standUp();
    Object.assign(player, { x: px, z: pz, feet: p.y, targetFeet: p.y, yaw: Math.atan2(-(x - px), -(z - pz)), pitch: p.pose === 'sit' ? -0.2 : -0.08, vx: 0, vz: 0 });
    if (isTouch || innerWidth <= 760) showSettings(false);
    showToast(`${p.role} · ${p.place}`); return true;
  }
  showToast(`Could not find a free spot next to ${p.role}`); return false;
}
$('familyApproach').onchange = (e) => { nav.approach = e.target.checked; saveNav(nav); family.setApproach(nav.approach); };
// Rooms tab: every room's lights per floor, and doors
let roomsFloor = 1;
document.querySelectorAll('#roomsFloorChips button').forEach((b) => (b.onclick = () => { roomsFloor = +b.dataset.rf; document.querySelectorAll('#roomsFloorChips button').forEach((c) => c.classList.toggle('on', c === b)); renderRoomList(); }));
function renderRoomList() {
  $('roomsFloor').textContent = FLOOR_NAMES[roomsFloor];
  const ul = $('roomList'); ul.innerHTML = '';
  for (const room of lights.roomsOn(roomsFloor)) {
    const st = lights.get(roomsFloor, room), li = document.createElement('li');
    li.innerHTML = `<span>${room}</span>`;
    const sel = document.createElement('select'); sel.setAttribute('aria-label', `${room} lights`);
    for (const [v, t] of [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']]) { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = st.mode === v; sel.appendChild(o); }
    sel.onchange = () => { lights.set(roomsFloor, room, { mode: sel.value }); sfx.click(); assignPool(true); syncLightUI(); };
    li.appendChild(sel); ul.appendChild(li);
  }
}
const setFloorLights = (mode) => { for (const room of lights.roomsOn(roomsFloor)) lights.set(roomsFloor, room, { mode }); sfx.click(); assignPool(true); renderRoomList(); syncLightUI(); };
$('allAuto').onclick = () => setFloorLights('auto');
$('allOff').onclick = () => setFloorLights('off');
$('doorsOpen').onclick = () => { doors.setAll(true); showToast('All doors open'); };
$('doorsClose').onclick = () => {
  // never shut a door on you
  const R = 0.22; let skipped = 0;
  for (const d of doors.doors.filter((d) => d.open)) { const r = doors.toggle(d, (c) => { const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1)); return (nx - player.x) ** 2 + (nz - player.z) ** 2 < R * R && player.feet < c.y1 && player.feet + 1.75 > c.y0; }); if (!r.ok) skipped++; }
  showToast(skipped ? 'Doors closed (except the one you are standing in)' : 'All doors closed');
};
// Sound and view
function applySound() { sfx.setVolume(nav.volume); sfx.setMuted(nav.muted); setAmbienceVolume(nav.muted ? 0 : nav.volume / 0.6 > 1 ? 1 : nav.volume / 0.6); }
$('volume').oninput = (e) => { nav.volume = parseFloat(e.target.value); saveNav(nav); applySound(); syncNavUI(); };
$('muted').onchange = (e) => { nav.muted = e.target.checked; saveNav(nav); applySound(); };
$('footsteps').onchange = (e) => { nav.footsteps = e.target.checked; saveNav(nav); };
$('uiScale').oninput = (e) => { nav.uiScale = parseFloat(e.target.value); saveNav(nav); applyView(); syncNavUI(); };
$('reducedMotion').onchange = (e) => { nav.reducedMotion = e.target.checked; saveNav(nav); applyView(); };
function applyView() { document.documentElement.style.setProperty('--ui', String(nav.uiScale)); document.body.classList.toggle('reduced', nav.reducedMotion); }
const syncNavUI0 = syncNavUI;
syncNavUI = function () {
  syncNavUI0();
  $('volume').value = nav.volume; $('volumeLbl').textContent = Math.round(nav.volume * 100) + '%';
  $('muted').checked = nav.muted; $('footsteps').checked = nav.footsteps; $('familyApproach').checked = nav.approach;
  $('uiScale').value = nav.uiScale; $('uiScaleLbl').textContent = Math.round(nav.uiScale * 100) + '%';
  $('reducedMotion').checked = nav.reducedMotion;
};
family.setApproach(nav.approach); applySound(); applyView();
syncNavUI();

// ---------- screenshot mode (Phase K) ----------
const SHOTS = {
  front: { view: 'doll', pos: [CENTER.x - 30, 6.5, CENTER.z + 3], tgt: [CENTER.x, 6.5, CENTER.z] },
  corner: { view: 'doll', pos: [CENTER.x - 22, 15, CENTER.z + 24], tgt: [CENTER.x, 6, CENTER.z] },
  top: { view: 'doll', pos: [CENTER.x - 0.5, 48, CENTER.z + 0.5], tgt: [CENTER.x, 0, CENTER.z] },
  living: { view: 'walk', at: [6.8, 5.2, 1, 0.9, -0.05] },
  terrace: { view: 'walk', at: [3.0, 6.0, 4, 2.4, 0.0], alt: [[6.4, 4.0], [4.5, 8.5], [8.0, 3.0], [2.0, 2.5]] },
};
let shotOn = false, shotFadeT = null;
function enterShot() {
  shotOn = true; closeTalk(); closeInfo(); $('lightPanel').classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  document.body.classList.add('shotmode'); $('shotBar').classList.remove('hidden');
  showSettings(false);
}
function exitShot() { if (!shotOn) return; shotOn = false; document.body.classList.remove('shotmode'); $('shotBar').classList.add('hidden'); state.floor = state.view === 'walk' ? playerLevel() : state.floor; syncFloorChips(); applyFloorVisibility(); }
function shotPreset(k) {
  const s = SHOTS[k]; if (!s) return;
  if (s.view === 'doll') {
    if (state.view !== 'doll') setView('doll');
    state.floor = 'all'; syncFloorChips(); applyFloorVisibility();
    camera.position.set(...s.pos); orbit.target.set(...s.tgt); camera.lookAt(...s.tgt); orbit.update();
  } else {
    if (state.view !== 'walk') setView('walk');
    standUp();
    const [x0, z0, f, yaw, pitch] = s.at, y = lv(f);
    const spots = [[x0, z0], ...(s.alt || [])];
    const ok = spots.find(([x, z]) => !blocked(x, z, y) && Math.abs((groundHeight(x, z, y) ?? -9) - y) < 0.05) || spots[0];
    Object.assign(player, { x: ok[0], z: ok[1], feet: y, targetFeet: y, yaw, pitch, vx: 0, vz: 0 });
  }
}
function saveShot() {
  renderView(0);
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a'); a.href = url; a.download = `kukade-villa-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  showToastShot('Picture saved');
  return url.length;
}
function showToastShot(t) { const bar = $('shotBar'); const old = $('shotSave').textContent; $('shotSave').textContent = t; setTimeout(() => ($('shotSave').textContent = old), 1400); bar.classList.remove('faded'); }
$('btnShot').onclick = () => enterShot();
document.querySelectorAll('#shotBar [data-shot]').forEach((b) => (b.onclick = () => { if (b.dataset.shot !== 'here') shotPreset(b.dataset.shot); }));
$('shotSave').onclick = () => saveShot();
$('shotExit').onclick = () => exitShot();
addEventListener('keydown', (e) => { if (shotOn && e.code === 'Escape') exitShot(); if (e.code === 'KeyP' && state.started && !e.target.closest?.('input[type=text], textarea')) { shotOn ? exitShot() : enterShot(); } });
$('btnFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
function showSettings(open) { $('panel').classList.toggle('collapsed', !open); $('btnPanel').setAttribute('aria-expanded', String(open)); $('btnPanel').classList.toggle('on', open); }
$('btnPanel').onclick = () => showSettings($('panel').classList.contains('collapsed'));
$('panelClose').onclick = () => showSettings(false);
const tourBtnLabel = () => { const sm = innerWidth < 480, t = state.tour ? (sm ? '■ End' : '■ End Tour') : (sm ? '▶ Tour' : '▶ Start Tour'); if ($('btnTour').textContent !== t) $('btnTour').textContent = t; };
setInterval(tourBtnLabel, 300);

$('btnStart').onclick = () => {
  state.started = true;
  $('welcome').classList.add('hidden'); $('topbar').classList.remove('hidden'); $('panel').classList.remove('hidden');
  // Small or touch screens start with the settings closed so they do not cover the view.
  showSettings(!(isTouch || innerWidth <= 760 || innerHeight <= 500));
  resetPlayer(); state.floor = playerLevel(); syncFloorChips(); setView('walk');
  startAmbience();
  elevator.unlockAudio();
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  if (state.view === 'plan') fitOrtho();
  if (photo && photo.ready && !photo.saving) { photo.dirty = true; photo.still = 0; }
});

// ---------- design mode (interiors): paint, tiles, wood, stone, wallpaper on any surface ----------
let designMode = null, designLoading = null, designEnsuring = null, designColliders = [];
state.sampleFurn = true;
function setSampleFurniture(v) {
  state.sampleFurn = v;
  for (const g of FURN.groups) if (g.position.y > 2) g.visible = v;
  for (const c of FURN.colliders) if (c.y0 > 2) c.off = !v;
  cullKey = ''; renderer.shadowMap.needsUpdate = true;
  rebuildLamps(); assignPool(true);
}
function designFloorNow() {
  if (state.view === 'walk') { const k = playerLevel(); return k >= 1 && k <= 3 ? k : null; }
  return typeof state.floor === 'number' && state.floor >= 1 && state.floor <= 3 ? state.floor : null;
}
// Stand in a room: the free spot nearest its middle, facing across the room's longer side.
function goToRoom(floor, r) {
  if (state.tour) exitTour();
  if (state.view !== 'walk') setView('walk');
  standUp();
  const y = lv(floor), cx = (r.x[0] + r.x[1]) / 2, cz = (r.z[0] + r.z[1]) / 2;
  let spot = null;
  for (let ring = 0; ring < 8 && !spot; ring++) for (let a = 0; a < 8 && !spot; a++) {
    const t = (a / 8) * Math.PI * 2, d = ring * 0.25, x = cx + Math.cos(t) * d, z = cz + Math.sin(t) * d;
    if (x < r.x[0] + 0.25 || x > r.x[1] - 0.25 || z < r.z[0] + 0.25 || z > r.z[1] - 0.25) continue;
    if (!blocked(x, z, y) && Math.abs((groundHeight(x, z, y) ?? -9) - y) < 0.06) spot = [x, z];
  }
  if (!spot) spot = [cx, cz];
  // look toward the farther wall
  const wide = r.x[1] - r.x[0] > r.z[1] - r.z[0];
  const yaw = wide ? (spot[0] < cx ? -Math.PI / 2 : Math.PI / 2) : (spot[1] < cz ? Math.PI : 0);
  Object.assign(player, { x: spot[0], z: spot[1], feet: y, targetFeet: y, yaw, pitch: -0.05, vx: 0, vz: 0 });
  state.floor = floor; syncFloorChips(); applyFloorVisibility();
}
// Builds design mode (panel closed). Also run at start when a design is saved, so your finishes
// and furniture show when you walk round without opening the panel.
async function ensureDesign() {
  if (designMode) return true;
  if (designEnsuring) return designEnsuring;
  designEnsuring = (async () => {
    $('btnDesign').textContent = 'Loading…';
    try {
      designLoading = designLoading || import('./design-ui.js');
      const { createDesignMode } = await designLoading;
      designMode = createDesignMode(THREE, {
        levelY: lv, levelGroups: house.levels, toast: showToast, goToRoom,
        showFloor: (n) => {
          if (state.view === 'walk') { const r = designMode.skins.rooms.find((x) => x.id === designMode.ui.room); goToRoom(n, r); return; }
          state.floor = n; syncFloorChips(); if (state.view === 'doll') setDollCam(); if (state.view === 'plan') setPlanCam(); applyFloorVisibility();
        },
        setSampleFurniture, sampleFurniture: () => state.sampleFurn, setInputLock,
        viewYaw: () => { if (state.view === 'walk') return player.yaw; if (state.view === 'plan') return 0; const d = camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(-d.x, -d.z); },
        lookPoint: (fl) => (state.view === 'walk' && playerLevel() === fl ? { x: player.x - Math.sin(player.yaw) * 1.5, z: player.z - Math.cos(player.yaw) * 1.5 } : null),
        onFurnitureChanged: (cols) => { designColliders = cols.slice(); allColliders = [...allColliders.filter((c) => !c.design), ...designColliders]; renderer.shadowMap.needsUpdate = true; },
        onSceneChanged: () => { if (designMode) Object.values(designMode.skins.byFloor).forEach((f) => collectLampMats(f.group)); renderer.shadowMap.needsUpdate = true; },
        onLampsChanged: (lamps, groups, litRooms = []) => {
          designLamps = lamps; designLitRooms = litRooms; groups.forEach((g) => collectLampMats(g));
          lampMats.forEach((mm) => { if (mm.userData.designGlow) mm.emissiveIntensity = lampsOn ? 1.2 : 0.05; });
          rebuildLamps(); assignPool(true); renderer.shadowMap.needsUpdate = true;
        },
        setTimeOfDay: (t) => { $('time').value = t; setTime(t); }, timeOfDay: () => state.time,
        onClose: () => { document.body.classList.remove('designing', 'dcollapsed'); $('btnDesign').classList.remove('on'); },
      });
    } catch (e) { console.error('design mode failed', e); showToast('Design mode could not start. Reload the page.'); $('btnDesign').textContent = 'Design'; return false; }
    $('btnDesign').textContent = 'Design';
    return true;
  })();
  const ok = await designEnsuring; designEnsuring = null; return ok;
}
async function openDesign() {
  if (photo) exitPhoto();
  if (shotOn) exitShot();
  if (!(await ensureDesign())) return;
  if (isTouch || innerWidth <= 760) showSettings(false);
  if (document.pointerLockElement) document.exitPointerLock();
  const fl = designFloorNow() || 1;
  if (state.view !== 'walk' && state.floor !== fl) { state.floor = fl; syncFloorChips(); applyFloorVisibility(); }
  designMode.open({ floor: fl, room: state.view === 'walk' ? roomAt(player.x, player.z, player.feet) : null });
  document.body.classList.add('designing'); $('btnDesign').classList.add('on');
}
$('btnDesign').onclick = () => (designMode && designMode.isOpen() ? designMode.close() : openDesign());
new MutationObserver(() => document.body.classList.toggle('dcollapsed', $('designPanel').classList.contains('collapsed'))).observe($('designPanel'), { attributes: true, attributeFilter: ['class'] });
// In design mode a short tap on the 3D view picks the surface under it; pressing on a piece of
// your furniture selects it and dragging moves it (looking around and orbiting pause meanwhile).
let tapStart = null;
const ndcOf = (e) => (document.pointerLockElement === renderer.domElement ? new THREE.Vector2(0, 0) : new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
renderer.domElement.addEventListener('pointerdown', (e) => {
  tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (!designMode || !designMode.isOpen() || state.tour) return;
  const fl = designFloorNow(); if (fl) tapStart.piece = designMode.pointerDown(ndcOf(e), activeCam, fl);
});
addEventListener('pointermove', (e) => { if (designMode && designMode.dragging()) designMode.pointerMove(ndcOf(e), activeCam); });
addEventListener('pointerup', (e) => {
  if (designMode && designMode.dragging()) { designMode.pointerUp(); tapStart = null; return; }
  if (e.target !== renderer.domElement) return;
  if (!designMode || !designMode.isOpen() || !tapStart || state.tour) return;
  const moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y), long = performance.now() - tapStart.t;
  const piece = tapStart.piece; tapStart = null;
  if (moved > 8 || long > 600 || piece) return; // a press on a piece already picked it
  const fl = designFloorNow();
  if (fl && !designMode.tap(ndcOf(e), activeCam, fl)) showToast('Tap a floor, wall or ceiling inside a flat');
});
addEventListener('pointercancel', () => { if (designMode && designMode.dragging()) designMode.pointerUp(); });

// ---------- loop ----------
const clock = new THREE.Clock();
let welcomeA = 0;
let frameNo = 0;
function frame() {
  frameNo++;
  const raw = clock.getDelta();
  trackQuality(raw * 1000);
  const dt = Math.min(raw, 0.05);
  if (state.debugCam) {
    camera.position.set(...state.debugCam.pos); camera.lookAt(...state.debugCam.tgt);
  } else if (!state.started) {
    welcomeA += dt * 0.06;
    const r = 30; camera.position.set(CENTER.x - Math.cos(welcomeA) * r, 9, CENTER.z + Math.sin(welcomeA) * r * 0.9);
    camera.lookAt(CENTER.x, 6.5, CENTER.z);
    } else if (photo) {
    if (photo.ready && !photo.saving) stepPhoto(dt);
    else if (!photo.saving) renderView(dt);
    requestAnimationFrame(frame); return;
  } else if (state.tour) updateTour(dt);
  else if (state.view === 'walk') { elevator.update(dt, player); updateWalk(dt); } // car first, so a rider moves with it in the same frame
  else if (state.view === 'doll') { if (!updateFlight(dt)) orbit.update(); }
  else if (state.view === 'plan') orbitO.update();
  if (state.started && (state.tour || state.view !== 'walk')) elevator.update(dt, null);
  doors.update(dt);
  if (interiors) interiors.update(dt);
  stepDayCycle(dt);
  updateRain(dt);
  cullSmallThings();
  if (liftMirror) liftMirror.visible = state.started && (state.view === 'walk' || !!state.tour) && elevator.inCar(camera.position.x, camera.position.z, camera.position.y - (player.pose ? 1.1 : 1.6));
  if (state.started) updateInteract();
  // Family: in walk view and the tour only your floor's people are drawn; your own character
  // appears (1st floor) only when you are not the camera (Dollhouse / Plan).
  const firstPerson = state.view === 'walk' || !!state.tour;
  familyTick(dt, firstPerson);
  poolTimer += dt; if (poolTimer > 0.4) { poolTimer = 0; assignPool(); drawMinimap(); if (state.view === 'walk' && !state.tour && state.started) { const k = playerLevel(); if (k !== state.floor) { state.floor = k; syncFloorChips(); } } }
  renderView(dt);
  if (state.view === 'plan') labelRenderer.render(scene, ortho);
  requestAnimationFrame(frame);
}

// Light switches, room overlays, door leaves and curtains are separate small meshes: in walk view
// only your own floor's are drawn (you cannot see into the other flats from inside).
let cullKey = '';
function cullSmallThings() {
  const walk = state.started && (state.view === 'walk' || !!state.tour);
  const k = walk ? levelOf(camera.position.y - 1.6) : -1, key = `${walk}|${k}|${interiors ? interiors.items.length : 0}`;
  if (key === cullKey) return; cullKey = key;
  for (const sw of lights.switches) sw.group.visible = !walk || sw.level === k;
  // door leaves and curtain stacks are separate meshes (they move): other floors' are hidden too
  for (const d of doors.doors) for (const l of d.leaves) l.pivot.visible = !walk || d.level === k || d.level === 0;
  if (interiors) for (const it of interiors.items) if (it.stacks) for (const st of it.stacks) st.visible = !walk || it.level === k;
  house.levels.forEach((g, n) => { const o = g.getObjectByName(`interiors-${n}`); if (o) o.visible = (!walk || n === k) && state.sampleFurn !== false; });
}
function familyTick(dt, firstPerson = state.view === 'walk' || !!state.tour) {
  family.update(dt, { viewer: camera.position, mode: firstPerson ? 'walk' : 'overview', floor: levelOf(camera.position.y - (player.pose && !state.tour ? 1.1 : 1.6)), showSelf: state.started && !firstPerson,
    me: firstPerson && state.started && !state.tour && !shotOn ? { x: player.x, z: player.z, feet: player.feet, busy: !!talking || !!player.pose || inLift() || !!infoItem || !$('lightPanel').classList.contains('hidden'), free: (x, z, y) => !blocked(x, z, y, true, 0.25) } : null });
}

// boot
setGraphics(gfx.choice);
setTime(state.time);
camera.position.set(-20, 9, 10); camera.lookAt(CENTER);
renderer.shadowMap.needsUpdate = true;
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
Promise.all([loadFurniture(), extrasReady]).then(() => {
  const b = $('btnStart'); b.disabled = false; b.textContent = 'Start Exploring';
  try { if (localStorage.getItem('kukade-design-v1')) ensureDesign(); } catch { /* storage blocked */ }
});
// expose for debugging / automated checks
window.__kukade = { design: () => designMode, activeCam: () => activeCam, openDesign, goToRoom, setSampleFurniture, extrasReady, snap: (n = 1) => { if (photo && photo.ready) { for (let i = 0; i < n; i++) PT.renderSample(); } else renderView(0); return renderer.domElement.toDataURL('image/jpeg', 0.85); }, photoState: () => photo && { ready: !!photo.ready, samples: PT && PT.samples, prepBlockMs: photo.prepBlockMs, awaitMs: photo.awaitMs, workerMs: photo.workerMs, bvhDeserializeMs: photo.bvhDeserializeMs, bvhApplyMs: photo.bvhApplyMs, bvhTris: photo.bvhTris, bvhMode: photo.bvhMode, importMs: photo.importMs, skyMs: photo.skyMs, ctorMs: photo.ctorMs, quality: photo.quality, scale: PT && PT.renderScale, saving: !!photo.saving, export: photo.export || null }, pt: () => PT, enterPhoto, exitPhoto, save4K, state, player, house, setView, setTime, startTour, gotoStop, nextStop, buildPath, losClear, STOPS, NODES, levelY: lv, groundHeight, blocked, tryMove, cornerSlide, nav, look, resetPlayer, keys, roomAt, updateWalk, elevator, doors, stepDayCycle, setTimeOfDay: (t) => { $('time').value = t; setTime(t); }, lights, openLights, assignPool, lampsOn: () => lampsOn, pool: () => POOL, family, openTalk, closeTalk, sayChoice, talking: () => talking, hold, LITE, gtao, composer, bloom, gfx, setGraphics, trackQuality, gpuName, showSettings, interact, focusTarget: () => focus, walkFloor, camera, renderer, scene, FURN: () => FURN, colliders: () => allColliders, interiors: () => interiors, familyTick, sfx, liftMirror, rain, setWeather, showTab, goToPerson, enterShot, exitShot, shotPreset, saveShot, shotOn: () => shotOn, renderRoomList, applySound, useItem, openInfo, closeInfo, standUp, infoItem: () => infoItem };
