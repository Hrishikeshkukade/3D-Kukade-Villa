// Design mode: the design file. Pure data and functions (no Three.js, no DOM) so it can be tested.
//
// A design holds one or more "looks" (step 6 lets you compare them). Each look has, per flat floor,
// the finish on every surface: key "roomId:surface" where surface is floor | ceiling | -x | +x | -z | +z
// (the room's wall on that side). It also keeps your own finishes ("My finishes") and the sizes
// you measured on site. Saved in this browser (localStorage) and as a file you can export.

export const FORMAT = 'kukade-design';
export const VERSION = 1;
export const STORAGE_KEY = 'kukade-design-v1';

export function newDesign() {
  return {
    format: FORMAT, version: VERSION, updated: new Date().toISOString(),
    active: 'look1',
    looks: { look1: { name: 'My design', floors: { 1: {}, 2: {}, 3: {} } } },
    custom: [],   // my finishes: { id, kind:'custom', base:'paint'|'tile'|..., name, brand, code, color, size:[w,l] }
    site: {},     // measured on site, per room id: { width, depth, by, at, note }
  };
}

export const key = (roomId, surface) => `${roomId}:${surface}`;
export const look = (d) => d.looks[d.active];

// ---------- looks (step 6): several complete designs side by side ----------
const stamp = (n) => { n.updated = new Date().toISOString(); return n; };
// A new look, copied from the active one (or empty). Returns { design, id }.
export function addLook(d, name, { copy = true } = {}) {
  const n = structuredClone(d);
  let i = Object.keys(n.looks).length + 1; while (n.looks[`look${i}`]) i++;
  const id = `look${i}`;
  n.looks[id] = copy ? { ...structuredClone(look(n)), name } : { name, floors: { 1: {}, 2: {}, 3: {} } };
  n.active = id;
  return { design: stamp(n), id };
}
export function renameLook(d, id, name) { const n = structuredClone(d); if (n.looks[id] && name.trim()) n.looks[id].name = name.trim().slice(0, 40); return stamp(n); }
export function deleteLook(d, id) {
  if (Object.keys(d.looks).length < 2 || !d.looks[id]) return d;
  const n = structuredClone(d); delete n.looks[id];
  if (n.active === id) n.active = Object.keys(n.looks)[0];
  if (n.prices) { /* prices are shared by all looks */ }
  return stamp(n);
}
export function setActiveLook(d, id) { if (!d.looks[id] || d.active === id) return d; const n = structuredClone(d); n.active = id; return n; }
// Rooms that differ between two looks on a floor (finishes, splits, ceilings, lights, furniture).
export function lookDiff(d, a, b, floor) {
  const A = d.looks[a], B = d.looks[b]; if (!A || !B) return [];
  const rooms = new Set();
  const cmp = (x = {}, y = {}, keyRoom = (k) => k.split(':')[0]) => { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) rooms.add(keyRoom(k)); };
  cmp(A.floors?.[floor], B.floors?.[floor]); cmp(A.splits?.[floor], B.splits?.[floor]);
  cmp(A.ceilings?.[floor], B.ceilings?.[floor], (k) => k); cmp(A.lights?.[floor], B.lights?.[floor], (k) => k);
  const items = (L) => JSON.stringify((L.items?.[floor] || []).map(({ uid, ...p }) => p).sort((p, q) => (p.type + p.x).localeCompare(q.type + q.x)));
  return { rooms: [...rooms], furniture: items(A) !== items(B) };
}
// Prices you typed for the shopping list, per line key (₹ per unit). Shared by all looks.
export function setPrice(d, key, price) {
  const n = structuredClone(d); n.prices ||= {};
  if (price > 0) n.prices[key] = Math.round(price * 100) / 100; else delete n.prices[key];
  return stamp(n);
}

export function getFinish(d, floor, roomId, surface) {
  return look(d).floors[floor]?.[key(roomId, surface)] ?? null;
}

// Returns a new design (the old one is left alone, so undo is just keeping the old object).
export function setFinish(d, floor, roomId, surfaces, finishId) {
  const n = structuredClone(d);
  const f = (look(n).floors[floor] ||= {});
  for (const s of [].concat(surfaces)) {
    if (finishId) f[key(roomId, s)] = finishId; else delete f[key(roomId, s)];
  }
  n.updated = new Date().toISOString();
  return n;
}

// Lower part of a wall (dado, kitchen or bathroom tiles) up to h mm: look.splits[floor]["room:side"] = { h, low }
export const getSplit = (d, floor, roomId, side) => look(d).splits?.[floor]?.[key(roomId, side)] || null;
export function setSplit(d, floor, roomId, sides, v) {
  const n = structuredClone(d);
  const sp = ((look(n).splits ||= {})[floor] ||= {});
  for (const s of [].concat(sides)) { if (v && v.low && v.h > 0) sp[key(roomId, s)] = { h: Math.round(v.h), low: v.low }; else delete sp[key(roomId, s)]; }
  n.updated = new Date().toISOString();
  return n;
}

// Step 5: look.ceilings[floor][room] = { type, h, band }; look.lights[floor][room] = [{ kind, count, metres, cct }]
export const getCeiling = (d, floor, roomId) => look(d).ceilings?.[floor]?.[roomId] || null;
export const getLights = (d, floor, roomId) => look(d).lights?.[floor]?.[roomId] || [];
export function setCeiling(d, floor, roomId, c) {
  const n = structuredClone(d); const m = ((look(n).ceilings ||= {})[floor] ||= {});
  if (c) m[roomId] = c; else delete m[roomId];
  n.updated = new Date().toISOString(); return n;
}
export function setLights(d, floor, roomId, list) {
  const n = structuredClone(d); const m = ((look(n).lights ||= {})[floor] ||= {});
  if (list && list.length) m[roomId] = list; else delete m[roomId];
  n.updated = new Date().toISOString(); return n;
}

export function copyFloor(d, from, to) {
  const n = structuredClone(d);
  look(n).floors[to] = structuredClone(look(n).floors[from] || {});
  (look(n).splits ||= {})[to] = structuredClone(look(n).splits[from] || {});
  (look(n).ceilings ||= {})[to] = structuredClone(look(n).ceilings[from] || {});
  (look(n).lights ||= {})[to] = structuredClone(look(n).lights[from] || {});
  const it = (look(n).items ||= {});
  it[to] = structuredClone(it[from] || []).map((p, i) => ({ ...p, uid: `${p.uid}-c${to}${i}` }));
  n.updated = new Date().toISOString();
  return n;
}

// ---------- furniture (step 3): look.items[floor] = [{ uid, type, x, z, rot, w, d, h, elev?, front?, color }] ----------
export const items = (d, floor) => look(d).items?.[floor] || [];
export function addItem(d, floor, p) {
  const n = structuredClone(d);
  const it = (look(n).items ||= {});
  const uid = p.uid || `i${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  (it[floor] ||= []).push({ ...p, uid });
  n.updated = new Date().toISOString();
  return { design: n, uid };
}
export function updateItem(d, floor, uid, patch) {
  const n = structuredClone(d);
  const list = look(n).items?.[floor] || [];
  const i = list.findIndex((p) => p.uid === uid); if (i < 0) return d;
  list[i] = { ...list[i], ...patch };
  n.updated = new Date().toISOString();
  return n;
}
export function removeItem(d, floor, uid) {
  const n = structuredClone(d);
  const it = look(n).items || {};
  it[floor] = (it[floor] || []).filter((p) => p.uid !== uid);
  n.updated = new Date().toISOString();
  return n;
}

export function addCustom(d, f) {
  const n = structuredClone(d);
  const id = f.id || `my-${Date.now().toString(36)}`;
  n.custom = n.custom.filter((c) => c.id !== id).concat([{ ...f, id, kind: 'custom' }]);
  n.updated = new Date().toISOString();
  return { design: n, id };
}

export function setSite(d, roomId, m) {
  const n = structuredClone(d);
  if (m) n.site[roomId] = { ...m, at: new Date().toISOString() }; else delete n.site[roomId];
  n.updated = new Date().toISOString();
  return n;
}

// Count of surfaces with a finish, per floor of the active look.
export function counts(d) {
  const out = {};
  for (const [fl, m] of Object.entries(look(d).floors)) out[fl] = Object.keys(m).length;
  return out;
}
export function itemCounts(d) {
  const out = { 1: 0, 2: 0, 3: 0 };
  for (const [fl, l] of Object.entries(look(d).items || {})) out[fl] = l.length;
  return out;
}

// ---------- checking a file before it replaces your design ----------
const SURF = /^[a-z0-9]+:(floor|ceiling|[+-][xz])$/;
export function validate(obj) {
  const errs = [];
  if (!obj || typeof obj !== 'object') return ['The file is not a design file.'];
  if (obj.format !== FORMAT) errs.push('The file is not a Kukade design file.');
  if (typeof obj.version !== 'number' || obj.version > VERSION) errs.push('The file was made by a newer version of the site. Reload the site and try again.');
  if (!obj.looks || typeof obj.looks !== 'object' || !obj.looks[obj.active]) errs.push('The file has no design in it.');
  else for (const [id, l] of Object.entries(obj.looks)) {
    if (!l || typeof l.name !== 'string' || typeof l.floors !== 'object') { errs.push(`Look ${id} is damaged.`); continue; }
    for (const [fl, m] of Object.entries(l.floors)) {
      if (!['1', '2', '3'].includes(String(fl))) errs.push(`Look ${id} has an unknown floor ${fl}.`);
      for (const [k, v] of Object.entries(m || {})) if (!SURF.test(k) || typeof v !== 'string') { errs.push(`Look ${id} has a damaged entry ${k}.`); break; }
    }
    for (const [fl, m] of Object.entries(l.splits || {})) for (const [k, v] of Object.entries(m || {})) if (!SURF.test(k) || !v || typeof v.low !== 'string' || !(v.h > 0 && v.h < 4000)) { errs.push(`Look ${id} has a damaged wall split ${k}.`); break; }
    for (const [fl, m] of Object.entries(l.ceilings || {})) for (const [k, v] of Object.entries(m || {})) if (!v || typeof v.type !== 'string' || (v.h != null && !(v.h > 2000 && v.h < 3200))) { errs.push(`Look ${id} has a damaged ceiling in ${k}.`); break; }
    for (const [fl, m] of Object.entries(l.lights || {})) for (const [k, v] of Object.entries(m || {})) if (!Array.isArray(v) || v.some((x) => !x || typeof x.kind !== 'string')) { errs.push(`Look ${id} has damaged lights in ${k}.`); break; }
    for (const [fl, list] of Object.entries(l.items || {})) {
      if (!Array.isArray(list)) { errs.push(`Look ${id} has damaged furniture on floor ${fl}.`); continue; }
      for (const p of list) if (!p || typeof p.type !== 'string' || ![p.x, p.z, p.w, p.d, p.h].every(Number.isFinite)) { errs.push(`Look ${id} has a damaged piece of furniture on floor ${fl}.`); break; }
    }
  }
  if (obj.accs != null && (!Array.isArray(obj.accs) || obj.accs.some((t) => !t || typeof t.label !== 'string' || ![t.w, t.d, t.h].every(Number.isFinite)))) errs.push('The file\'s "My accessories" list is damaged.');
  if (!Array.isArray(obj.custom)) errs.push('The file\'s "My finishes" list is damaged.');
  if (!obj.site || typeof obj.site !== 'object') errs.push('The file\'s site measurements are damaged.');
  if (obj.prices != null && (typeof obj.prices !== 'object' || Object.values(obj.prices).some((v) => !(Number.isFinite(v) && v >= 0)))) errs.push('The file\'s prices are damaged.');
  return errs;
}

export function parse(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { errors: ['The file could not be read. Is it a design file exported from this site?'] }; }
  const errors = validate(obj);
  return errors.length ? { errors } : { design: obj };
}

export const serialize = (d) => JSON.stringify(d, null, 1);

// localStorage wrappers (storage passed in so tests can use a fake one)
export function load(storage = globalThis.localStorage) {
  try {
    const t = storage?.getItem(STORAGE_KEY);
    if (!t) return newDesign();
    const r = parse(t);
    return r.design || newDesign();
  } catch { return newDesign(); }
}
export function save(d, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE_KEY, serialize(d)); return true; } catch { return false; }
}
