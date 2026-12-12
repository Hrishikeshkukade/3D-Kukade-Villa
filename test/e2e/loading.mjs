// The page must never sit on "Loading…" for ever. 1) normal start; 2) a module that fails to
// load shows "The villa could not start" with a Reload button; 3) every local module is
// requested with its ?v= version, so old cached copies are never mixed with new ones.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/loading.mjs
import { openApp } from './harness.mjs';
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
{
  const { page, errors, close } = await openApp({ width: 1280, height: 720, startWalk: false });
  const urls = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => /localhost:\d+\/[a-z0-9-]+\.js/.test(u)));
  const bare = urls.filter((u) => !/\?v=[0-9a-f]{10}$/.test(u));
  check(urls.length > 20 && bare.length === 0, `normal start: ${urls.length} local modules, all versioned (${bare.length} without ?v=)`);
  const st = await page.evaluate(() => ({ hidden: document.getElementById('loading').classList.contains('hidden'), build: document.getElementById('build').textContent }));
  check(st.hidden, `"Loading…" goes away (${st.build})`);
  check(errors.filter((e) => !/ERR_FAILED/.test(e)).length === 0, 'no console errors');
  await close();
}
{
  // a broken download of one module
  const { page, close } = await openApp({ width: 390, height: 844, startWalk: false, mobile: true, beforeGoto: (p) => p.route(/\/family\.js\?v=/, (r) => r.fulfill({ status: 404, body: '' })), noWait: true });
  await page.waitForFunction(() => /could not start/.test(document.getElementById('loading').textContent), null, { timeout: 120000, polling: 500 }).then(() => check(true, 'a module that fails to load shows "The villa could not start" and a Reload button')).catch(() => check(false, 'error message did not appear'));
  check(await page.isVisible('#reloadBtn'), 'Reload button visible');
  await close();
}
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
