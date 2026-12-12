// Design mode step 8 in the real app, against the Firebase emulators (no real accounts): sign in,
// share the design, a second family member sees it, opens it and votes, comments, the warning
// before replacing someone's newer design, and an account that is not on the family list.
// Run: npm run test:family   (starts the auth and firestore emulators; needs Java)
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/design3'));
fs.mkdirSync(out, { recursive: true });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const D = (page, fn, arg) => page.evaluate(fn, arg);
const press = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); e.click(); });
const NM = path.join(root, 'node_modules/firebase');

// the family rules, with test accounts in place of the real addresses
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8').replace("'family.member1@gmail.com'", "'mom@example.com'").replace("'family.member2@gmail.com'", "'dad@example.com'");
const put = await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-kukade:securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rules }] } }) });
check(put.ok, `family rules loaded into the emulator (${put.status})`);

const routeFirebase = (page) => page.route('https://www.gstatic.com/firebasejs/**', (r) => {
  const f = path.join(NM, path.basename(new URL(r.request().url()).pathname));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404 });
  r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
});
const fam = (page) => D(page, () => window.__kukade.design().family.state());
// sign in the way the button does, then wait for the panel to show it
const signIn = async (page, email, name) => { await D(page, async ({ email, name }) => { const fu = window.__kukade.design().family; await fu.ensure(); for (let i = 0; i < 5; i++) { try { await fu.cloud().signInForTest(email, name); break; } catch (e) { if (i === 4) throw e; await new Promise((r) => setTimeout(r, 3000)); } } fu.refreshUser(); }, { email, name }); await until(page, (e) => window.__kukade.design().family.state().user?.email === e, email); };
const until = (page, fn, arg, t = 90000) => page.waitForFunction(fn, arg, { timeout: t, polling: 300 }).then(() => true).catch(() => false);

{
  const { page, errors, close } = await openApp({ width: 1280, height: 720, query: '?fbemu=9099,8085', beforeGoto: routeFirebase });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.clear());
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await page.$eval('#dFamily', (d) => { d.open = true; d.dispatchEvent(new Event('toggle')); });
  check(await until(page, () => !!document.getElementById('dFamIn')), 'Family section loads and offers Google sign-in');
  // Mom: a design with two looks, shared
  await D(page, () => { const dm = window.__kukade.design(); dm.setMode('finish'); });
  await page.$eval('#dRoom', (e) => { e.value = 'living'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await press(page, '#dSurf [data-s="floor"]'); await press(page, '#dKinds [data-k="wood"]'); await press(page, '#dGrid [data-fin="wood-teak"]');
  await press(page, '#dLookNew');
  await press(page, '#dKinds [data-k="tile"]'); await press(page, '#dGrid [data-fin="tile-statuario-800x1600"]');
  await signIn(page, 'mom@example.com', 'Mom');
  check(await until(page, () => /Signed in as/.test(document.getElementById('dFamUser').textContent)), 'Mom is signed in');
  check(/Nothing has been shared yet/.test(await page.textContent('#dFamShared')), 'nothing shared yet');
  await page.fill('#dFamNote', 'Two ideas for the living room');
  await press(page, '#dFamShare');
  check(await until(page, () => /shared by Mom/.test(document.getElementById('dFamShared').textContent)), `Mom shares: ${await page.textContent('#dFamShared')}`);
  check(await until(page, () => document.querySelectorAll('#dFamVotes [data-vote]').length === 2), 'both looks are up for a vote');
  await press(page, '#dFamVotes [data-vote="look2"]');
  const momVoted = await until(page, () => /👍 1/.test(document.querySelector('#dFamVotes [data-vote="look2"]')?.textContent));
  check(momVoted, 'Mom votes for the marble look');
  await page.$eval('#dFamVotes [data-cmt="look2"]', (e) => { e.value = 'Brighter, I like it'; });
  await press(page, '#dFamVotes [data-send="look2"]');
  check(await until(page, () => /Mom:\s*Brighter/.test(document.getElementById('dFamVotes').textContent)), 'Mom comments');
  await page.screenshot({ path: path.join(out, 'm1_family_mom.png') });

  // Dad, on his own phone (same page here: sign out, a fresh browser store, sign in as Dad)
  await press(page, '#dFamOut');
  check(await until(page, () => !!document.getElementById('dFamIn')), 'signed out');
  await D(page, () => localStorage.removeItem('kukade-family-seen'));
  await signIn(page, 'dad@example.com', 'Dad');
  check(await until(page, () => /shared by Mom/.test(document.getElementById('dFamShared').textContent) && /new for you/.test(document.getElementById('dFamShared').textContent)), 'Dad sees the family design, marked new');
  // the warning before replacing a newer design he has not opened
  await page.$eval('#dFamShare', (e) => e.click());
  check(/newer design/.test(await page.textContent('#dFamShare')), `sharing first asks: ${(await page.textContent('#dFamShare')).slice(0, 80)}`);
  await page.waitForTimeout(6500);
  // open it
  await page.$eval('#dFamOpen', (e) => { e.click(); e.click(); });
  const opened = await until(page, () => { const d = window.__kukade.design().design; return Object.keys(d.looks).length === 2 && d.looks.look1.floors[1]['living:floor'] === 'wood-teak'; });
  check(opened, 'Dad opens the family design: both looks, with the teak floor');
  await press(page, '#dFamVotes [data-vote="look1"]');
  check(await until(page, () => /👍 1/.test(document.querySelector('#dFamVotes [data-vote="look1"]')?.textContent) && /👍 1/.test(document.querySelector('#dFamVotes [data-vote="look2"]')?.textContent)), 'Dad votes; each look has one vote');
  await press(page, '#dFamVotes [data-vote="look1"]');
  check(await until(page, () => /👍 0/.test(document.querySelector('#dFamVotes [data-vote="look1"]')?.textContent)), 'tapping again takes the vote back');
  check(/Most liked so far: Marble|Most liked so far:\s*Look 2/.test(await page.textContent('#dFamVotes')), `leader shown: ${(await page.textContent('#dFamVotes')).slice(0, 60)}`);
  await page.screenshot({ path: path.join(out, 'm2_family_dad.png') });

  // someone not on the list
  await press(page, '#dFamOut'); await until(page, () => !!document.getElementById('dFamIn'));
  await signIn(page, 'stranger@example.com', 'Stranger');
  check(await until(page, () => /not on the family list/.test(document.getElementById('dFamErr').textContent)), `an account not on the list is refused: ${await page.textContent('#dFamErr')}`);
  // Firestore closes its long-poll channels on sign-out: those aborted requests are not errors
  const realErrors = errors.filter((e) => !/permission|PERMISSION_DENIED|Missing or insufficient/i.test(e) && !/request failed: http:\/\/127\.0\.0\.1:8085\/google\.firestore\.v1\.Firestore\/(Write|Listen)\/channel/.test(e));
  check(realErrors.length === 0, `no page errors apart from the expected refusal (${realErrors.length}) ${realErrors.slice(0, 3).join(' | ')}`);
  await close();
}
{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2, query: '?fbemu=9099,8085', beforeGoto: routeFirebase });
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await page.$eval('#dFamily', (d) => { d.open = true; d.dispatchEvent(new Event('toggle')); d.scrollIntoView(); });
  await signIn(page, 'mom@example.com', 'Mom');
  check(await until(page, () => document.querySelectorAll('#dFamVotes [data-vote]').length === 2), 'phone: the family design and votes show');
  const fits = await page.$eval('#designPanel', (e) => e.querySelector('.d-body').scrollWidth <= e.clientWidth + 1);
  check(fits, 'phone: the family section fits the screen width');
  await page.$eval('#dFamVotes', (e) => e.scrollIntoView());
  await page.screenshot({ path: path.join(out, 'm3_phone_family.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
fs.writeFileSync(path.join(out, 'family-e2e.log'), log.join('\n') + '\n');
say(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
