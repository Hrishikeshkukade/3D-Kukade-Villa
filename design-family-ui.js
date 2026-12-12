// Design mode, step 8 in the panel: sign in with Google, share your design with the family, open
// the family design, and vote and comment on its looks. Everything here is optional: the rest of
// design mode works without an account and saves in this browser as before.

import { sharedRecord, readShared, tally, leader, shareWarning, when, errorText } from './design-family.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEEN_KEY = 'kukade-family-seen';

export function createFamilyUI({ $, deps, getDesign, commit, confirmInline }) {
  let cloud = null, connecting = null, user = null, shared = null, votes = [], unsub = [], err = '';
  const seen = () => +(localStorage.getItem(SEEN_KEY) || 0);
  const setSeen = (ms) => { try { localStorage.setItem(SEEN_KEY, String(ms)); } catch { /* private mode */ } };

  async function ensure() {
    if (cloud) return cloud;
    if (!connecting) {
      connecting = (async () => {
        const { connectCloud } = await import('./design-cloud.js');
        const emu = new URLSearchParams(location.search).get('fbemu');
        cloud = await connectCloud(emu ? { emulator: { auth: `http://127.0.0.1:${emu.split(',')[0]}`, firestore: ['127.0.0.1', +emu.split(',')[1]], projectId: 'demo-kukade' } } : {});
        cloud.onUser((u) => { if (u?.uid === user?.uid) return; user = u; listen(); render(); });
        user = cloud.me(); if (user) listen(); render();
        return cloud;
      })().catch((e) => { connecting = null; err = 'Could not load the family sharing (no internet?). ' + errorText(e); render(); throw e; });
    }
    return connecting;
  }
  function listen() {
    unsub.forEach((f) => f()); unsub = []; shared = null; votes = [];
    if (!user) return;
    const fail = (e) => { err = errorText(e); render(); };
    unsub.push(cloud.watch((s) => { shared = s; err = ''; render(); }, fail));
    unsub.push(cloud.watchVotes((v) => { votes = v; render(); }, fail));
  }
  // Do not wait for Firebase's own sign-in event (it can be slow on a phone): update at once.
  function refreshUser() { const u = cloud?.me() || null; if (u?.uid === user?.uid) return; user = u; listen(); render(); }
  const run = (fn) => async (...a) => { try { err = ''; await ensure(); await fn(...a); } catch (e) { err = errorText(e); } render(); };

  function render() {
    const box = $('dFamBody'); if (!box) return;
    if (!cloud) setHTML('dFamUser', connecting ? 'Connecting…' : '');
    else setHTML('dFamUser', user ? `Signed in as <b>${esc(user.name)}</b> <button id="dFamOut" class="btn sm" type="button">Sign out</button>` : '<button id="dFamIn" class="btn sm" type="button">Sign in with Google</button>');
    $('dFamErr').textContent = err; $('dFamErr').classList.toggle('hidden', !err);
    $('dFamActions').classList.toggle('hidden', !user);
    if (!user) { setHTML('dFamShared', cloud ? 'Sign in to share designs and vote. Only family accounts can see the family design.' : ''); setVotesHTML(''); return; }
    setHTML('dFamShared', shared ? `Family design: <b>${esc((shared.looks || []).map((l) => l.name).join(', '))}</b>, shared by ${esc(shared.by)}${shared.at ? ` on ${esc(when(shared.at))}` : ''}${shared.note ? ` · “${esc(shared.note)}”` : ''}${shared.at > seen() && shared.uid !== user.uid ? ' · <b>new for you</b>' : ''}` : 'Nothing has been shared yet. Share your design so the family can see it.');
    $('dFamOpen').disabled = !shared;
    // votes on the looks of the family design
    if (!shared) { setVotesHTML(''); return; }
    const t = tally(shared.looks || [], votes, user.uid); const lead = leader(t);
    setVotesHTML(`<h4 class="d-h">Vote for a look</h4>${lead ? `<p class="d-tip">Most liked so far: <b>${esc(lead.name)}</b></p>` : ''}` + t.map((l) => `
      <div class="d-vote"><div class="d-row"><b>${esc(l.name)}</b><button type="button" class="btn sm${l.mine ? ' on' : ''}" data-vote="${esc(l.id)}" aria-pressed="${l.mine}">👍 ${l.up}</button></div>
      ${l.names.length ? `<small>${esc(l.names.join(', '))}</small>` : ''}
      ${l.comments.map((c) => `<small class="d-cmt"><b>${esc(c.name)}:</b> ${esc(c.text)}</small>`).join('')}
      <div class="d-row"><input data-cmt="${esc(l.id)}" maxlength="500" placeholder="Comment on ${esc(l.name)}" aria-label="Comment on ${esc(l.name)}"><button type="button" class="btn sm" data-send="${esc(l.id)}">Send</button></div></div>`).join(''));
  }
  // Snapshots arrive often (every vote, comment or confirmation). Only redraw the votes when they
  // changed, and keep any comment you are typing (and its focus) across a redraw.
  let votesHTML = '';
  const last = {};
  function setHTML(id, html) { if (last[id] === html) return; last[id] = html; $(id).innerHTML = html; }
  function setVotesHTML(html) {
    if (html === votesHTML) return;
    const box = $('dFamVotes'); const typed = {}; const focus = document.activeElement?.dataset?.cmt;
    box.querySelectorAll('[data-cmt]').forEach((i) => { if (i.value) typed[i.dataset.cmt] = i.value; });
    box.innerHTML = votesHTML = html;
    box.querySelectorAll('[data-cmt]').forEach((i) => { if (typed[i.dataset.cmt]) i.value = typed[i.dataset.cmt]; if (i.dataset.cmt === focus) i.focus(); });
  }

  // events
  $('dFamily').addEventListener('toggle', () => { if ($('dFamily').open) { ensure().catch(() => {}); render(); } });
  $('dFamBody').addEventListener('click', run(async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'dFamIn') { await cloud.signIn(); refreshUser(); deps.toast('Signed in'); }
    else if (t.id === 'dFamOut') { await cloud.signOut(); refreshUser(); deps.toast('Signed out'); }
    else if (t.id === 'dFamShare') {
      const w = shareWarning(shared, seen(), user.uid);
      if (w && !confirmInline(t, `${w} Share anyway?`)) return;
      const rec = sharedRecord(getDesign(), user, $('dFamNote').value);
      await cloud.publish(rec); setSeen(Date.now()); $('dFamNote').value = '';
      deps.toast('Shared with the family');
    } else if (t.id === 'dFamOpen') {
      if (!shared) return;
      if (!confirmInline(t, 'Replace the design in this browser with the family design? (Undo brings yours back)')) return;
      const r = readShared(shared);
      if (r.errors) { err = r.errors.join(' '); return; }
      setSeen(shared.at || Date.now());
      commit(r.design, `Opened the family design shared by ${shared.by}`);
    } else if (t.dataset.vote) {
      const id = t.dataset.vote;
      let my = votes.find((v) => v.uid === user.uid);
      const up = my?.picks?.[id] !== 1;
      // show the vote at once (the database confirms it a moment later)
      if (!my) { my = { uid: user.uid, name: user.name, picks: {} }; votes = [...votes, my]; }
      my.picks = { ...my.picks, [id]: up ? 1 : 0 }; render();
      await cloud.vote(id, up);
    } else if (t.dataset.send) {
      const i = $('dFamVotes').querySelector(`[data-cmt="${CSS.escape(t.dataset.send)}"]`);
      if (!i || !i.value.trim()) return;
      await cloud.comment(t.dataset.send, i.value.trim()); i.value = ''; deps.toast('Comment sent');
    }
  }));

  return { render, ensure, refreshUser, state: () => ({ user, shared, votes, err, connected: !!cloud }), cloud: () => cloud };
}
