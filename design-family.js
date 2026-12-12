// Design mode, step 8: family sharing and voting, the parts that need no network (so they can be
// tested): what the shared design looks like, how votes add up, and what to warn about before
// sharing or opening.

import * as S from './design-state.js';

// The shared document: the design as JSON text plus who shared it and when.
export function sharedRecord(design, user, note = '') {
  const looks = Object.entries(design.looks).map(([id, l]) => ({ id, name: l.name }));
  return { design: S.serialize(design), looks, by: user.name || user.email || 'Someone', email: user.email || '', uid: user.uid, note: String(note).slice(0, 200), version: 1 };
}

// Read a shared document back into a design. { design } or { errors }.
export function readShared(rec) {
  if (!rec || typeof rec.design !== 'string') return { errors: ['Nothing has been shared yet.'] };
  return S.parse(rec.design);
}

// votes: [{ uid, name, picks: { lookId: 1 }, comments: { lookId: text } }] → per look of the
// shared design: { id, name, up, names, comments: [{ name, text }], mine }
export function tally(looks, votes, myUid) {
  return looks.map((l) => {
    const yes = votes.filter((v) => v.picks?.[l.id] === 1);
    const comments = votes.filter((v) => typeof v.comments?.[l.id] === 'string' && v.comments[l.id].trim()).map((v) => ({ name: v.name || 'Someone', text: v.comments[l.id].trim(), mine: v.uid === myUid }));
    return { id: l.id, name: l.name, up: yes.length, names: yes.map((v) => v.name || 'Someone'), comments, mine: yes.some((v) => v.uid === myUid) };
  }).sort((a, b) => b.up - a.up);
}

// The leader, or null when nobody voted or two looks are level.
export function leader(t) {
  if (!t.length || !t[0].up) return null;
  return t.length > 1 && t[1].up === t[0].up ? null : t[0];
}

// Before sharing: warn when someone else shared after the version you last opened, so you do not
// replace their changes without seeing them.
export function shareWarning(shared, lastSeenAt, myUid) {
  if (!shared || !shared.at) return null;
  const at = +shared.at;
  if (shared.uid !== myUid && (!lastSeenAt || at > lastSeenAt)) return `${shared.by} shared a newer design (${when(at)}) that you have not opened. Sharing now replaces it for everyone (it stays in the history).`;
  return null;
}

export function when(ms) {
  const d = new Date(ms);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Friendly text for Firebase errors.
export function errorText(e) {
  const c = String(e?.code || e?.message || e);
  if (/permission-denied|insufficient permissions/i.test(c)) return 'This Google account is not on the family list. Ask Hrishikesh to add it in the Firebase rules.';
  if (/popup-closed|cancelled-popup/i.test(c)) return 'Sign-in was closed before it finished.';
  if (/popup-blocked/i.test(c)) return 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (/unauthorized-domain/i.test(c)) return 'This web address is not allowed to sign in yet. Add it in Firebase: Authentication → Settings → Authorized domains.';
  if (/unavailable|network|offline|failed to fetch/i.test(c)) return 'No connection to the family database. Check the internet and try again.';
  if (/not-found/i.test(c)) return 'The family database is not set up yet (Firestore Database in the Firebase console).';
  return `Something went wrong: ${c}`;
}
