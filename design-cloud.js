// Design mode, step 8: the connection to Firebase (Google sign-in and the Firestore database).
// The Firebase library is only downloaded when you open the Family section, so the villa stays
// light for everyone else.
//
// Data (all under homes/kukade):
//   homes/kukade                 the family design: { design (JSON text), looks, by, email, uid, at, note }
//   homes/kukade/history/{id}    every design ever shared (never changed or deleted), so nothing is lost
//   homes/kukade/votes/{uid}     one per person: { name, picks: { lookId: 1 }, comments: { lookId: text }, at }

import { FIREBASE_CONFIG, FIREBASE_SDK, HOME_DOC } from './firebase-config.js';

const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK}`;

// emulator: { auth: 'http://127.0.0.1:9099', firestore: ['127.0.0.1', 8085] } for tests only.
export async function connectCloud({ emulator = null } = {}) {
  const [A, U, F] = await Promise.all([import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`), import(`${CDN}/firebase-firestore.js`)]);
  const config = emulator ? { ...FIREBASE_CONFIG, apiKey: 'demo-key', projectId: emulator.projectId || FIREBASE_CONFIG.projectId } : FIREBASE_CONFIG;
  const app = A.getApps().find((a) => a.name === 'kukade') || A.initializeApp(config, 'kukade');
  const auth = U.getAuth(app);
  const db = F.getFirestore(app);
  if (emulator && !auth.emulatorConfig) { U.connectAuthEmulator(auth, emulator.auth, { disableWarnings: true }); F.connectFirestoreEmulator(db, ...emulator.firestore); }
  const home = F.doc(db, ...HOME_DOC);
  const toMs = (t) => (t && t.toMillis ? t.toMillis() : t || 0);
  const me = () => { const u = auth.currentUser; return u ? { uid: u.uid, name: u.displayName || u.email, email: u.email } : null; };

  return {
    me,
    onUser(cb) { return U.onAuthStateChanged(auth, () => cb(me())); },
    async signIn() {
      const p = new U.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await U.signInWithPopup(auth, p); } catch (e) {
        if (/popup-blocked|operation-not-supported/.test(e.code || '')) return U.signInWithRedirect(auth, p);
        throw e;
      }
      return me();
    },
    signOut: () => U.signOut(auth),
    // tests only (the auth emulator accepts an unsigned Google token)
    async signInForTest(email, name) {
      if (!emulator) throw new Error('only with the emulator');
      await U.signInWithCredential(auth, U.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })));
      return me();
    },
    // Share: replaces the family design and keeps a copy in the history, in one step.
    async publish(rec) {
      const b = F.writeBatch(db);
      const data = { ...rec, at: F.serverTimestamp() };
      b.set(home, data);
      b.set(F.doc(F.collection(home, 'history')), data);
      await b.commit();
    },
    async load() { const s = await F.getDoc(home); return s.exists() ? { ...s.data(), at: toMs(s.data().at) } : null; },
    watch(cb, onErr) { return F.onSnapshot(home, (s) => cb(s.exists() ? { ...s.data(), at: toMs(s.data().at) } : null), onErr); },
    watchVotes(cb, onErr) { return F.onSnapshot(F.collection(home, 'votes'), (q) => cb(q.docs.map((d) => ({ uid: d.id, ...d.data() }))), onErr); },
    async vote(lookId, up) {
      const u = me(); const ref = F.doc(home, 'votes', u.uid);
      await F.setDoc(ref, { name: u.name, picks: { [lookId]: up ? 1 : 0 }, at: F.serverTimestamp() }, { merge: true });
    },
    async comment(lookId, text) {
      const u = me(); const ref = F.doc(home, 'votes', u.uid);
      await F.setDoc(ref, { name: u.name, comments: { [lookId]: String(text).slice(0, 500) }, at: F.serverTimestamp() }, { merge: true });
    },
    async history(n = 10) {
      const q = F.query(F.collection(home, 'history'), F.orderBy('at', 'desc'), F.limit(n));
      return (await F.getDocs(q)).docs.map((d) => ({ id: d.id, ...d.data(), at: toMs(d.data().at) }));
    },
  };
}
