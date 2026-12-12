// Checks the Firestore security rules (firestore.rules) against the Firebase emulator:
// family accounts can share, read, add history and vote; anyone else is refused; history can
// never be changed or deleted; nobody can vote as someone else.
// Run: npx firebase-tools emulators:exec --only firestore --project demo-kukade "node test/firebase/rules.check.mjs"
// (needs `npm i --no-save @firebase/rules-unit-testing firebase firebase-tools` and Java)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8')
  .replace("'family.member1@gmail.com'", "'mom@example.com'").replace("'family.member2@gmail.com'", "'dad@example.com'");
const env = await initializeTestEnvironment({ projectId: 'demo-kukade', firestore: { rules, host: '127.0.0.1', port: 8085 } });
let fails = 0; const ok = async (p, msg) => { try { await p; console.log('OK  ', msg); } catch (e) { fails++; console.log('FAIL', msg, e.message); } };

const user = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const mom = user('mom', 'mom@example.com'), dad = user('dad', 'Dad@Example.com'), guest = user('guest', 'guest@example.com'), unverified = user('x', 'mom@example.com', false);
const anon = env.unauthenticatedContext().firestore();
const rec = (uid) => ({ design: '{"format":"kukade-design"}', looks: [], by: 'Mom', uid, at: serverTimestamp() });
const home = (db) => doc(db, 'homes', 'kukade');

await ok(assertSucceeds(setDoc(home(mom), rec('mom'))), 'a family member can share the design');
await ok(assertSucceeds(getDoc(home(dad))), 'another family member (email in any case) can read it');
await ok(assertFails(getDoc(home(guest))), 'a Google account not on the list cannot read it');
await ok(assertFails(getDoc(home(anon))), 'someone not signed in cannot read it');
await ok(assertFails(getDoc(home(unverified))), 'an account with an unverified email cannot read it');
await ok(assertFails(setDoc(home(guest), rec('guest'))), 'a Google account not on the list cannot change it');
await ok(assertFails(setDoc(home(dad), rec('mom'))), 'you cannot share in someone else\'s name');
await ok(assertFails(setDoc(home(mom), { ...rec('mom'), design: 5 })), 'a damaged design is refused');
await ok(assertFails(setDoc(home(mom), { ...rec('mom'), at: new Date(2020, 0, 1) })), 'a faked date is refused');
const h = await addDoc(collection(home(mom), 'history'), rec('mom')).catch((e) => { fails++; console.log('FAIL history add', e.message); });
if (h) console.log('OK   a family member can add to the history');
if (h) {
  await ok(assertFails(updateDoc(doc(mom, 'homes', 'kukade', 'history', h.id), { by: 'x' })), 'the history cannot be changed');
  await ok(assertFails(deleteDoc(doc(dad, 'homes', 'kukade', 'history', h.id))), 'the history cannot be deleted');
}
await ok(assertSucceeds(setDoc(doc(dad, 'homes', 'kukade', 'votes', 'dad'), { name: 'Dad', picks: { look1: 1 } })), 'a family member can vote');
await ok(assertFails(setDoc(doc(dad, 'homes', 'kukade', 'votes', 'mom'), { name: 'Mom', picks: { look1: 1 } })), 'nobody can vote as someone else');
await ok(assertFails(setDoc(doc(guest, 'homes', 'kukade', 'votes', 'guest'), { name: 'G', picks: { look1: 1 } })), 'an account not on the list cannot vote');
await ok(assertFails(setDoc(doc(mom, 'other', 'x'), { a: 1 })), 'nothing else in the database can be written');

await env.cleanup();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
