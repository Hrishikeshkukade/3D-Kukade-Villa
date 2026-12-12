// The family (Phase E): nine people in the three flats, plus your own character.
// Built in code from simple shapes on a small bone hierarchy (no model files, so no
// licence questions, and light enough for an Intel UHD laptop or a phone). Roles only:
// no names or personal details are invented.
//
//   1st floor: Mom, Dad              (you are the camera; your own character stands here
//                                     only when you are not walking in first person)
//   2nd floor: Uncle, Aunty, Brother, Sister
//   3rd floor: Uncle, Aunty, Little Sister
//
// Poses: idle (breathing, weight shift), sit, walk, talk, wave. Heads turn to look at you.
// Coordinates are flat-local (x north→south, z east→west); y is added per floor.

export const FAMILY_CONFIG = Object.freeze({
  enabled: true, lookAt: true, talkRange: 2.2,
  // Phase J: people start conversations on their own. Standing people walk up to you (straight
  // line only, never through furniture or walls); seated people call out when you come near.
  approach: true, approachFrom: 6.0, stopAt: 1.25, walkSpeed: 0.85, callOut: 3.0,
  firstDelay: 5, cooldown: 75, waitFor: 10,
});

// Conversations (Phase J). hello: what they say when they come to you. Each choice is what you
// say and their answer. Roles only; nothing personal is invented.
export const CHATS = {
  mom1: { hello: 'There you are! I just put the water on. Tea?', choices: [
    ['Yes please, with ginger', 'Ginger tea, coming up. Sit in the living room, I will bring biscuits too.'],
    ['Not now, maybe later', 'Okay, but drink some water at least. You look tired.'],
    ['What is for dinner?', 'Dal, rice and your favourite bhaji. Do not snack too much before.'] ] },
  dad1: { hello: 'Come here, look at this. Sit for a minute.', choices: [
    ['What are you watching?', 'The news. Same as always, everyone shouting. Sit, sit.'],
    ['How is your health?', 'All good. I walked in the morning. The doctor will be happy.'],
    ['I will be back', 'Fine, fine. Switch the light off in your room when you leave it.'] ] },
  uncle2: { hello: 'Arre, you came down! Come, sit.', choices: [
    ['How is work going?', 'Busy, but good. Weekends are for family, that is the rule.'],
    ['Need anything?', 'No, no. Just come and sit sometimes, that is enough.'],
    ['See you later', 'Okay. Tell your Dad I will come up in the evening.'] ] },
  aunty2: { hello: 'Good that you came. Food will be ready soon, stay and eat.', choices: [
    ['What are you making?', 'Poha now, and puran poli for tonight. Taste and tell me.'],
    ['Can I help?', 'You can set the plates on the dining table. That is a big help.'],
    ['I already ate', 'Already? Then at least have some sweet. Just a little.'] ] },
  brother2: { hello: 'Hey! I was about to come up and find you.', choices: [
    ['Want to play a game?', 'Yes! Two rounds, then I have to study. Do not tell Aunty.'],
    ['What are you up to?', 'Setting up the new speaker. The sound is crazy, wait till you hear it.'],
    ['Later', 'Okay, okay. Message me when you are free.'] ] },
  sister2: { hello: 'Oh good, you are here. Come see the balcony!', choices: [
    ['What is on the balcony?', 'I repotted the plants. The tulsi is finally growing properly.'],
    ['How are studies?', 'Exams next month. I am fine, just a lot of reading.'],
    ['See you', 'Bye! Do not forget we are all eating together on Sunday.'] ] },
  uncle3: { hello: 'Welcome, welcome! Come, sit with me a while.', choices: [
    ['How are you?', 'Very good. The terrace garden is coming along nicely, go and see it.'],
    ['Have you eaten?', 'Yes, your Aunty does not let anyone stay hungry in this house.'],
    ['I will come back', 'Come back soon, we will have tea on the terrace.'] ] },
  aunty3: { hello: 'You came up! Wait, I made something sweet for you.', choices: [
    ['What did you make?', 'Shira, with lots of ghee and cashews. Take a plate.'],
    ['Just a little', 'A little means a full plate in this house. Here.'],
    ['Maybe later', 'I will keep it aside for you. Do not forget.'] ] },
  little3: { hello: 'Yay, you are here! Play with me, please?', choices: [
    ['What shall we play?', 'Hide and seek! You count to twenty. No peeking!'],
    ['Show me your drawing', 'Look, this is our house, and this is the lift going up!'],
    ['Later, okay?', 'Promise? Pinky promise? Okay, later.'] ] },
};

// Clothing colours and build per role. Body sizes in metres.
const LOOKS = {
  mom:     { h: 1.58, build: 1.06, skin: '#b07a55', hair: '#1d1612', style: 'bun',   outfit: 'saree',  top: '#a3243b', bottom: '#a3243b', accent: '#e0b54a', bindi: true },
  dad:     { h: 1.72, build: 1.12, skin: '#9c6a48', hair: '#3a3530', style: 'short', outfit: 'kurta',  top: '#e9e2d0', bottom: '#cfc8b6', accent: '#8a7a5a', grey: true, moustache: true, glasses: true },
  uncle:   { h: 1.70, build: 1.10, skin: '#a06c4a', hair: '#26201b', style: 'short', outfit: 'shirt',  top: '#5d7fa6', bottom: '#3b3f46', accent: '#2a2a2a', moustache: true },
  aunty:   { h: 1.57, build: 1.05, skin: '#b78260', hair: '#1a1410', style: 'braid', outfit: 'salwar', top: '#2f7f6f', bottom: '#e8dcc0', accent: '#d9b44a', bindi: true },
  brother: { h: 1.76, build: 1.0,  skin: '#a8724f', hair: '#16120f', style: 'short', outfit: 'tee',    top: '#2b2f38', bottom: '#4a5f86', accent: '#eaeaea' },
  sister:  { h: 1.61, build: 0.96, skin: '#b98563', hair: '#18120e', style: 'long',  outfit: 'kurti',  top: '#e8a33a', bottom: '#f2ece0', accent: '#b5482d' },
  little:  { h: 1.16, build: 0.9,  skin: '#bf8b66', hair: '#1a130f', style: 'pony',  outfit: 'frock',  top: '#e86f9a', bottom: '#e86f9a', accent: '#ffffff', child: true },
  me:      { h: 1.74, build: 1.0,  skin: '#a5704d', hair: '#15110e', style: 'short', outfit: 'tee',    top: '#3d6b4f', bottom: '#2e3542', accent: '#f0f0f0' },
};

// Who is where. pose: 'stand' | 'sit'. face: direction they look by default (dx, dz).
// Greeting: one role-fitting line for the talk panel (full conversations come in Phase J).
export const MEMBERS = [
  { id: 'mom1', role: 'Mom', look: 'mom', floor: 1, at: [9.55, 2.62], face: [-0.35, 1], pose: 'stand', place: 'Kitchen',
    greet: 'You are back! Sit, sit. Shall I make you a cup of tea?' },
  { id: 'dad1', role: 'Dad', look: 'dad', floor: 1, at: [2.9, 3.32], face: [0, 1], pose: 'sit', seat: 0.44, place: 'Living room',
    greet: 'Come, sit with me. How was your day? The news is on.' },
  { id: 'me1', role: 'You', look: 'me', floor: 1, at: [4.05, 3.95], face: [-1, -0.2], pose: 'stand', place: 'Living room', self: true },
  { id: 'uncle2', role: 'Uncle', look: 'uncle', floor: 2, at: [2.9, 3.32], face: [0, 1], pose: 'sit', seat: 0.44, place: 'Living room',
    greet: 'Arre, come in! Tell me, how is everything going?' },
  { id: 'aunty2', role: 'Aunty', look: 'aunty', floor: 2, at: [9.55, 2.62], face: [-0.35, 1], pose: 'stand', place: 'Kitchen',
    greet: 'Good timing, food is almost ready. You will eat with us, no?' },
  { id: 'brother2', role: 'Brother', look: 'brother', floor: 2, at: [4.1, 5.2], face: [-1, 0.3], pose: 'stand', place: 'Living room',
    greet: 'Hey! Want to play a game later? I just set it up.' },
  { id: 'sister2', role: 'Sister', look: 'sister', floor: 2, at: [5.1, 2.55], face: [-1, 0.4], pose: 'stand', place: 'Living room',
    greet: 'Oh hi! Come see the view from the balcony, it is lovely right now.' },
  { id: 'uncle3', role: 'Uncle', look: 'uncle', floor: 3, at: [4.55, 4.55], face: [-1, 0], pose: 'sit', seat: 0.46, place: 'Living room',
    greet: 'Welcome, welcome! Come, sit. Have you eaten?' },
  { id: 'aunty3', role: 'Aunty', look: 'aunty', floor: 3, at: [9.55, 2.62], face: [-0.35, 1], pose: 'stand', place: 'Kitchen',
    greet: 'You came up! I made something sweet, wait, let me get you some.' },
  { id: 'little3', role: 'Little Sister', look: 'little', floor: 3, at: [1.75, 4.75], face: [1, 0], pose: 'stand', place: 'Living room',
    greet: 'Yay, you are here! Will you play with me? Please?' },
];

const FLOOR_NAMES = ['Stilt floor', '1st floor', '2nd floor', '3rd floor', 'Terrace'];

export function createFamily(THREE, { levelY, config = {} } = {}) {
  const cfg = { ...FAMILY_CONFIG, ...config };
  const mats = new Map();
  const mat = (color, rough = 0.75) => {
    const k = color + rough;
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
    return mats.get(k);
  };
  const geo = {
    sph: new THREE.SphereGeometry(0.5, 16, 12),
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.CylinderGeometry(0.5, 1, 1, 18, 1, true),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
    disc: new THREE.CircleGeometry(0.5, 20),
  };
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false });
  const mesh = (parent, g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); parent.add(o); return o;
  };
  const pivot = (parent, x, y, z) => { const p = new THREE.Object3D(); p.position.set(x, y, z); parent.add(p); return p; };
  // Capsules are made at their real size (scaling one would squash its round ends), cached.
  const caps = new Map();
  const capsule = (r, len) => { const k = `${r.toFixed(3)}|${len.toFixed(3)}`; if (!caps.has(k)) caps.set(k, new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10)); return caps.get(k); };
  // A limb segment hanging down from a pivot: capsule of radius r and total length len.
  const seg = (parent, r, len, m) => mesh(parent, capsule(r, len - 2 * r), m, 1, 1, 1, 0, -len / 2, 0);

  function buildPerson(L) {
    const s = L.h / 1.72, b = L.build, child = !!L.child;
    const skin = mat(L.skin, 0.6), top = mat(L.top, 0.8), bottom = mat(L.bottom, 0.8), hairM = mat(L.hair, 0.55), accent = mat(L.accent, 0.5);
    const dark = mat('#141414', 0.4), shoe = mat(child ? '#c23b5a' : '#2a2420', 0.6);
    const legLen = (child ? 0.5 : 0.86) * s / (child ? 0.67 : 1), torso = (child ? 0.38 : 0.52) * s / (child ? 0.67 : 1);
    const root = new THREE.Group();
    const body = pivot(root, 0, 0, 0);
    const hips = pivot(body, 0, legLen, 0);
    const hipW = 0.1 * b * s;
    const legs = [-1, 1].map((side) => {
      const thigh = pivot(hips, side * hipW, 0, 0);
      seg(thigh, 0.065 * b * s, legLen * 0.52, bottom);
      const knee = pivot(thigh, 0, -legLen * 0.5, 0);
      seg(knee, 0.052 * b * s, legLen * 0.5, L.outfit === 'frock' ? skin : bottom);
      mesh(knee, geo.box, shoe, 0.1 * s, 0.06 * s, 0.24 * s, 0, -legLen * 0.48, 0.05 * s);
      return { thigh, knee };
    });
    // torso
    const spine = pivot(hips, 0, 0, 0);
    mesh(spine, capsule(0.15 * b * s, torso * 0.7), top, 1.1, 1, 0.68, 0, torso * 0.5, 0);
    const chest = pivot(spine, 0, torso, 0);
    // clothing below the waist
    if (L.outfit === 'saree' || L.outfit === 'salwar' || L.outfit === 'kurti' || L.outfit === 'kurta' || L.outfit === 'frock') {
      const long = L.outfit === 'saree' ? legLen * 0.98 : L.outfit === 'frock' ? legLen * 0.62 : legLen * 0.55;
      const m = L.outfit === 'saree' ? bottom : top;
      mesh(hips, geo.cone, m, 0.3 * b * s, long, 0.24 * b * s, 0, -long / 2 + 0.06 * s, 0);
      if (L.outfit === 'saree') {
        mesh(hips, geo.cyl, accent, 0.3 * b * s * 2, 0.035, 0.24 * b * s * 2, 0, -long + 0.08 * s, 0); // border
        const pallu = mesh(chest, geo.box, bottom, 0.1 * s, torso * 1.05, 0.23 * b * s, 0.06 * s, -torso * 0.45, 0.005);
        pallu.rotation.z = 0.55;
        mesh(chest, geo.box, accent, 0.03 * s, torso * 1.05, 0.235 * b * s, 0.115 * s, -torso * 0.45, 0.004).rotation.z = 0.55;
      }
      if (L.outfit === 'salwar') mesh(chest, geo.box, accent, 0.36 * b * s, 0.03, 0.24 * b * s, 0, -torso * 0.05, 0).rotation.z = -0.5; // dupatta
    }
    if (L.outfit === 'shirt') for (let i = 0; i < 4; i++) mesh(chest, geo.sph, dark, 0.012, 0.012, 0.01, 0, -0.05 - i * torso * 0.22, 0.1 * b * s);
    // neck and head
    const neck = pivot(chest, 0, 0.02, 0);
    mesh(neck, geo.cyl, skin, 0.08 * s, 0.09 * s, 0.08 * s, 0, 0.04 * s, 0);
    const head = pivot(neck, 0, 0.1 * s, 0);
    const hs = child ? 1.18 : 1; // children: bigger head for their size
    const R = 0.105 * s * hs;
    mesh(head, geo.sph, skin, R * 2, R * 2.3, R * 2.1, 0, R * 1.05, 0);
    mesh(head, geo.sph, skin, R * 0.5, R * 0.6, R * 0.35, 0, R * 0.95, R * 1.02); // nose
    for (const sx of [-1, 1]) {
      mesh(head, geo.sph, mat('#f4f1ea', 0.3), R * 0.36, R * 0.26, R * 0.12, sx * R * 0.38, R * 1.25, R * 0.92);
      mesh(head, geo.sph, dark, R * 0.2, R * 0.22, R * 0.1, sx * R * 0.38, R * 1.25, R * 0.98);
      mesh(head, geo.box, hairM, R * 0.42, R * 0.07, R * 0.08, sx * R * 0.38, R * 1.5, R * 0.9).rotation.z = sx * -0.12;
      mesh(head, geo.sph, skin, R * 0.25, R * 0.45, R * 0.2, sx * R * 1.0, R * 1.1, 0); // ears
    }
    const mouth = mesh(head, geo.box, mat('#7a3b34', 0.6), R * 0.5, R * 0.07, R * 0.06, 0, R * 0.62, R * 0.98);
    if (L.bindi) mesh(head, geo.sph, mat('#b0102a', 0.4), R * 0.1, R * 0.1, R * 0.05, 0, R * 1.62, R * 1.0);
    if (L.moustache) mesh(head, geo.box, mat(L.grey ? '#5a5650' : L.hair, 0.6), R * 0.62, R * 0.09, R * 0.1, 0, R * 0.74, R * 1.0);
    if (L.glasses) for (const sx of [-1, 1]) {
      const g = mesh(head, new THREE.TorusGeometry(0.5, 0.08, 6, 16), dark, R * 0.42, R * 0.38, R * 0.4, sx * R * 0.38, R * 1.25, R * 1.06);
      g.userData.shared = false;
    }
    // hair
    mesh(head, geo.sph, hairM, R * 2.1, R * 1.5, R * 2.15, 0, R * 1.55, -R * 0.08); // cap
    if (L.grey) for (const sx of [-1, 1]) mesh(head, geo.sph, mat('#8d8880', 0.6), R * 0.3, R * 0.6, R * 0.8, sx * R * 0.95, R * 1.3, -R * 0.2);
    if (L.style === 'bun') mesh(head, geo.sph, hairM, R * 0.9, R * 0.8, R * 0.8, 0, R * 1.3, -R * 1.05);
    if (L.style === 'braid') for (let i = 0; i < 5; i++) mesh(head, geo.sph, hairM, R * 0.42, R * 0.5, R * 0.42, 0, R * (0.9 - i * 0.55), -R * 1.0);
    if (L.style === 'long') mesh(head, geo.box, hairM, R * 1.9, R * 2.6, R * 0.5, 0, R * 0.2, -R * 0.75);
    if (L.style === 'pony') { mesh(head, geo.sph, accent, R * 0.35, R * 0.35, R * 0.35, 0, R * 1.5, -R * 1.05); mesh(head, capsule(R * 0.22, R * 0.5), hairM, 1, 1, 1, 0, R * 0.9, -R * 1.15); }
    // arms
    const shW = 0.19 * b * s * (child ? 0.95 : 1), armLen = legLen * 0.82;
    const sleeveLong = L.outfit === 'kurta' || L.outfit === 'kurti' || L.outfit === 'salwar' || L.outfit === 'shirt';
    const arms = [-1, 1].map((side) => {
      const shoulder = pivot(chest, side * shW, -0.04 * s, 0);
      mesh(shoulder, geo.sph, top, 0.1 * b * s, 0.1 * b * s, 0.1 * b * s, 0, 0, 0);
      seg(shoulder, 0.045 * b * s, armLen * 0.5, L.outfit === 'saree' || L.outfit === 'frock' ? skin : top);
      if (L.outfit === 'saree' || L.outfit === 'frock') mesh(shoulder, capsule(0.052 * b * s, 0.05 * s), top, 1, 1, 1, 0, -0.06 * s, 0);
      const elbow = pivot(shoulder, 0, -armLen * 0.48, 0);
      seg(elbow, 0.038 * b * s, armLen * 0.46, sleeveLong ? top : skin);
      mesh(elbow, geo.sph, skin, 0.075 * s, 0.1 * s, 0.05 * s, 0, -armLen * 0.48, 0); // hand
      if (L.outfit === 'saree' || L.bindi) mesh(elbow, geo.cyl, accent, 0.075 * s, 0.015, 0.075 * s, 0, -armLen * 0.4, 0); // bangles
      return { shoulder, elbow };
    });
    // contact shadow (blob): the sun shadows are baked once, people move
    const blob = new THREE.Mesh(geo.disc, shadowMat); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; blob.scale.setScalar(0.55 * s); root.add(blob);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    return { root, body, hips, spine, chest, neck, head, legs, arms, mouth, legLen, s };
  }

  const people = MEMBERS.map((m) => {
    const L = LOOKS[m.look];
    const rig = buildPerson(L);
    rig.root.name = `family-${m.id}`;
    const y = levelY(m.floor);
    rig.root.position.set(m.at[0], y, m.at[1]);
    const yaw0 = Math.atan2(m.face[0], m.face[1]);
    rig.root.rotation.y = yaw0;
    const p = { ...m, rig, y, yaw0, yaw: yaw0, state: m.pose === 'sit' ? 'sit' : 'idle', t: Math.random() * 10, talkT: 0, waveT: 0, headYaw: 0, headPitch: 0,
      collider: m.pose === 'sit' ? null : { x0: m.at[0] - 0.22, x1: m.at[0] + 0.22, z0: m.at[1] - 0.22, z1: m.at[1] + 0.22, y0: y, y1: y + L.h, family: m.id } };
    return p;
  });
  const colliders = people.filter((p) => p.collider).map((p) => p.collider);

  function pose(p, dt, viewer) {
    const r = p.rig, t = (p.t += dt);
    const L = r.legs, A = r.arms;
    // reset
    r.body.position.y = 0; r.hips.rotation.set(0, 0, 0); r.spine.rotation.set(0, 0, 0); r.chest.rotation.set(0, 0, 0);
    for (const l of L) { l.thigh.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    for (const [i, a] of A.entries()) { a.shoulder.rotation.set(0, 0, (i ? -1 : 1) * 0.08); a.elbow.rotation.set(-0.12, 0, 0); }
    const breath = Math.sin(t * 1.6) * 0.012;
    r.chest.scale.setScalar(1 + breath * 0.4);
    if (p.state === 'sit') {
      const drop = r.legLen - p.seat; r.body.position.y = -drop;
      for (const l of L) { l.thigh.rotation.x = -Math.PI / 2; l.knee.rotation.x = Math.PI / 2; }
      for (const a of A) { a.shoulder.rotation.x = -0.35; a.elbow.rotation.x = -0.9; }
      r.spine.rotation.x = -0.08;
    } else if (p.state === 'walk') {
      const ph = t * 6.5;
      L[0].thigh.rotation.x = Math.sin(ph) * 0.45; L[1].thigh.rotation.x = -Math.sin(ph) * 0.45;
      L[0].knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.7; L[1].knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.7;
      A[0].shoulder.rotation.x = -Math.sin(ph) * 0.4; A[1].shoulder.rotation.x = Math.sin(ph) * 0.4;
      r.body.position.y = Math.abs(Math.cos(ph)) * 0.025;
    } else {
      // idle: slow weight shift, hands relaxed
      const sh = Math.sin(t * 0.5);
      r.hips.rotation.z = sh * 0.025; r.spine.rotation.z = -sh * 0.03;
      L[0].knee.rotation.x = Math.max(0, sh) * 0.08; L[1].knee.rotation.x = Math.max(0, -sh) * 0.08;
    }
    if (p.talkT > 0) {
      // talking: hand gestures and mouth
      p.talkT -= dt;
      const g = Math.sin(t * 3.1), g2 = Math.sin(t * 2.3 + 1);
      A[1].shoulder.rotation.x = (p.state === 'sit' ? -0.5 : -0.35) + g * 0.18; A[1].elbow.rotation.x = -1.1 + g2 * 0.25;
      A[1].shoulder.rotation.z = -0.25;
      r.mouth.scale.y = (0.07 + Math.max(0, Math.sin(t * 13)) * 0.12) * (r.mouth.userData.sy || (r.mouth.userData.sy = r.mouth.scale.y / 0.07));
    } else if (r.mouth.userData.sy) r.mouth.scale.y = 0.07 * r.mouth.userData.sy;
    if (p.waveT > 0) {
      p.waveT -= dt;
      A[0].shoulder.rotation.set(0, 0, 2.5); A[0].elbow.rotation.set(0, 0, 0.35 + Math.sin(t * 9) * 0.35);
    }
    // look at the viewer: head (and a little of the chest) turns, within comfortable limits
    let hy = 0, hp = 0;
    if (cfg.lookAt && viewer) {
      const hx = p.rig.root.position.x, hz = p.rig.root.position.z;
      const dx = viewer.x - hx, dz = viewer.z - hz, d = Math.hypot(dx, dz);
      if (d < 4.5 && Math.abs(viewer.y - (p.y + 1.5)) < 2) {
        let a = Math.atan2(dx, dz) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
        if (Math.abs(a) < 1.9) { hy = Math.max(-1.1, Math.min(1.1, a)); hp = Math.max(-0.4, Math.min(0.4, -Math.atan2(viewer.y - (p.y + r.legLen * 1.9), d))) ; }
      }
    }
    p.headYaw += (hy - p.headYaw) * Math.min(1, dt * 4); p.headPitch += (hp - p.headPitch) * Math.min(1, dt * 4);
    r.neck.rotation.set(p.headPitch * 0.6, p.headYaw * 0.75, 0); r.chest.rotation.y += p.headYaw * 0.25;
  }

  // Turn the whole body to face a point (used when you talk to someone standing).
  function faceTo(p, x, z) {
    if (p.state === 'sit') return;
    p.yaw = Math.atan2(x - p.rig.root.position.x, z - p.rig.root.position.z);
  }

  let viewMode = 'walk', activeFloor = 1;
  function update(dt, { viewer = null, mode = 'walk', floor = 1, showSelf = false, me = null } = {}) {
    viewMode = mode; activeFloor = floor; clock += dt;
    for (const p of people) {
      const visible = cfg.enabled && (p.self ? showSelf : true) && (mode !== 'walk' || p.floor === floor);
      p.rig.root.visible = visible;
      if (p.collider) p.collider.off = !visible;
      if (!visible) continue;
      if (mode === 'walk') life(p, dt, me);
      // body yaw eases towards the target
      let d = p.yaw - p.rig.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      p.rig.root.rotation.y += d * Math.min(1, dt * 5);
      if (Math.abs(d) < 1e-3 && p.talkT <= 0 && !p.talking && (p.mode || 'home') === 'home') p.yaw += (p.yaw0 - p.yaw) * Math.min(1, dt * 0.5);
      pose(p, dt, viewer);
    }
  }

  // Nearest family member you could talk to: same floor, within range, roughly in front of you.
  function nearest(px, pz, feet, yaw) {
    let best = null, bd = cfg.talkRange;
    for (const p of people) {
      if (p.self || !p.rig.root.visible || Math.abs(feet - p.y) > 0.4) continue;
      const P = pos(p), dx = P.x - px, dz = P.z - pz, d = Math.hypot(dx, dz);
      if (d > bd) continue;
      const facing = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1);
      if (facing < 0.35) continue;
      bd = d; best = p;
    }
    return best;
  }
  function talk(p, viewer, { initiated = false } = {}) {
    p.talkT = 4.5; p.talking = true;
    if (viewer) faceTo(p, viewer.x, viewer.z);
    if (p.state !== 'sit') p.waveT = 1.4;
    const c = CHATS[p.id];
    return { role: p.role, floor: FLOOR_NAMES[p.floor], place: p.place, line: initiated && c ? c.hello : p.greet, choices: c ? c.choices.map((x) => x[0]) : [], initiated };
  }
  function reply(p, i) {
    const c = CHATS[p.id]; if (!c || !c.choices[i]) return null;
    p.talkT = 4; return { you: c.choices[i][0], line: c.choices[i][1] };
  }
  function endTalk(p) {
    if (!p) return;
    p.talking = false; p.talkT = Math.min(p.talkT, 0.3);
    if (p.mode === 'came' || p.mode === 'toYou') { p.mode = 'back'; p.state = 'walk'; }
    p.nextT = clock + cfg.cooldown;
  }

  // ---- Phase J: coming to you ----
  // free(x, z, y): is a 0.25 m circle at (x, z) clear of walls and furniture?
  let clock = 0;
  const pos = (p) => p.rig.root.position;
  function lineClear(free, x0, z0, x1, z1, y) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.2));
    for (let i = 1; i <= n; i++) if (!free(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, y)) return false;
    return true;
  }
  function moveTo(p, tx, tz, dt) {
    const P = pos(p), dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
    const stepLen = Math.min(d, cfg.walkSpeed * dt);
    if (d > 1e-4) { P.x += (dx / d) * stepLen; P.z += (dz / d) * stepLen; p.yaw = Math.atan2(dx, dz); }
    if (p.collider) { p.collider.x0 = P.x - 0.22; p.collider.x1 = P.x + 0.22; p.collider.z0 = P.z - 0.22; p.collider.z1 = P.z + 0.22; }
    p.stepAcc = (p.stepAcc || 0) + stepLen;
    if (p.stepAcc > 0.55) { p.stepAcc = 0; hooks.onStep && hooks.onStep(p); }
    return d - stepLen;
  }
  const hooks = {};
  function life(p, dt, me) {
    if (!cfg.approach || !me || p.self) return;
    const P = pos(p), sameFloor = Math.abs(me.feet - p.y) < 0.4;
    const dx = me.x - P.x, dz = me.z - P.z, d = Math.hypot(dx, dz);
    if (p.nextT == null) p.nextT = 0;
    if (!sameFloor || me.busy) p.seenT = 0; else p.seenT = (p.seenT || 0) + dt;
    if (p.talking) return;
    if (p.mode === 'toYou') {
      // walk up to you; give up if the way is blocked or you went away
      const tx = me.x - (dx / d) * cfg.stopAt, tz = me.z - (dz / d) * cfg.stopAt;
      const nx = P.x + (dx / d) * 0.3, nz = P.z + (dz / d) * 0.3;
      if (!sameFloor || d > cfg.approachFrom + 1.5 || !me.free(nx, nz, p.y)) { p.mode = 'back'; return; }
      if (moveTo(p, tx, tz, dt) < 0.03 || d <= cfg.stopAt + 0.02) { p.mode = 'came'; p.state = 'idle'; p.waitT = 0; hooks.onApproach && hooks.onApproach(p); }
      return;
    }
    if (p.mode === 'came') { p.waitT += dt; p.yaw = Math.atan2(dx, dz); if (p.waitT > cfg.waitFor || d > 3.5 || !sameFloor) { p.mode = 'back'; p.state = 'walk'; p.nextT = clock + cfg.cooldown; } return; }
    if (p.mode === 'back') {
      p.state = 'walk';
      if (moveTo(p, p.at[0], p.at[1], dt) < 0.02) { p.mode = 'home'; p.state = 'idle'; p.yaw = p.yaw0; }
      return;
    }
    // at home: start something?
    if (clock < p.nextT || p.seenT < cfg.firstDelay || me.busy) return;
    if (p.pose === 'sit') {
      if (d < cfg.callOut) { p.nextT = clock + cfg.cooldown; p.waitT = 0; hooks.onApproach && hooks.onApproach(p); }
      return;
    }
    if (d > cfg.stopAt + 0.4 && d < cfg.approachFrom) {
      const tx = me.x - (dx / d) * cfg.stopAt, tz = me.z - (dz / d) * cfg.stopAt;
      if (lineClear(me.free, P.x, P.z, tx, tz, p.y)) { p.mode = 'toYou'; p.state = 'walk'; p.home = [P.x, P.z]; }
      else p.nextT = clock + 3; // look again in a few seconds
    }
  }

  return {
    people, colliders, update, nearest, talk, reply, endTalk, hooks,
    // send everyone home and reset their timers (used when settings change)
    reset() { for (const p of people) { if (p.self) continue; const P = pos(p); P.x = p.at[0]; P.z = p.at[1]; if (p.collider) Object.assign(p.collider, { x0: p.at[0] - 0.22, x1: p.at[0] + 0.22, z0: p.at[1] - 0.22, z1: p.at[1] + 0.22 }); p.mode = 'home'; p.state = p.pose === 'sit' ? 'sit' : 'idle'; p.yaw = p.yaw0; p.nextT = 0; p.seenT = 0; } },
    setApproach(on) { cfg.approach = !!on; if (!on) this.reset(); },
    get approach() { return cfg.approach; },
    where: (p) => [pos(p).x, pos(p).z],
    groupsByFloor: (f) => people.filter((p) => p.floor === f).map((p) => p.rig.root),
    setEnabled(on) { cfg.enabled = !!on; },
    get enabled() { return cfg.enabled; },
  };
}
