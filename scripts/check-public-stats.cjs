const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
function load(file, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, Date, AbortSignal, ...globals });
  return exports;
}
const { parseStatsResult } = load('lib/public-stats.ts');
const columns = ['supporters', 'actions', 'helpful', 'responses', 'generated_at'];
const fixture = (values = [3, 8, 4, 5]) => ({ columns, results: [[...values, new Date().toISOString()]], raw_private_field: 'must not escape' });
(async () => {
  assert.equal(parseStatsResult(fixture([0, 0, 0, 0])).actions, 0);
  assert.equal(Object.keys(parseStatsResult(fixture())).length, 7);
  for (const invalid of [null, {}, { ...fixture(), results: [] }, { ...fixture(), columns: ['wrong'] }, fixture([2, 1, 0, 0]), fixture([0, 0, 6, 5]), fixture([-1, 1, 0, 0]), fixture(['1', 1, 0, 0]), { ...fixture(), results: [[1, 1, 0, 0, '2020-01-01']] }, { ...fixture(), query_status: { complete: false } }]) assert.throws(() => parseStatsResult(invalid));
  const env = { POSTHOG_STATS_API_KEY: 'test-only', POSTHOG_STATS_PROJECT_ID: '789561' };
  let called = 0;
  let provider = { ok: true, json: async () => fixture() };
  const handler = load('api/stats.ts', { process: { env }, require: () => ({ parseStatsResult }), fetch: async (url, options) => {
    called++;
    assert.equal(url, 'https://us.posthog.com/api/projects/789561/endpoints/cfs-public-community-stats/run/');
    assert.deepEqual(JSON.parse(options.body), { refresh: 'force' });
    assert.equal(options.redirect, 'error');
    return provider;
  } }).default;
  async function invoke(method = 'GET') {
    const result = { headers: {} };
    await handler({ method, query: { query: 'SELECT private data' } }, { setHeader(k,v) { result.headers[k] = v; }, status(code) { result.status = code; return this; }, json(body) { result.body = body; } });
    return result;
  }
  assert.equal((await invoke('POST')).status, 405);
  assert.equal(called, 0);
  let result = await invoke();
  assert.equal(result.status, 200);
  assert.ok(result.headers['Cache-Control'].includes('s-maxage=60'));
  assert.equal(result.body.raw_private_field, undefined);
  provider = { ok: false };
  result = await invoke(); assert.equal(result.status, 503); assert.equal(result.headers['Cache-Control'], 'no-store');
  env.POSTHOG_STATS_HOST = 'https://untrusted.example';
  const before = called; assert.equal((await invoke()).status, 503); assert.equal(called, before);
  console.log('PASS stats parsing, zero totals, malformed/stale rejection, fixed query, host guard, cache and sanitized failures');

  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    let response = parseStatsResult(fixture());
    let httpStatus = 200;
    let statsRequests = 0;
    await page.route('**/api/stats', route => { statsRequests++; return route.fulfill({ status: httpStatus, contentType: 'application/json', body: JSON.stringify(response) }); });
    const url = process.env.PILOT_URL || 'http://127.0.0.1:4173';
    async function openStatsPreview() {
      await page.goto(url);
      assert.equal(await page.locator('#community').isVisible(), false);
      // Exercise the retained stats UI without changing its public visibility.
      await page.locator('#community').evaluate(section => { section.hidden = false; });
    }
    await openStatsPreview(); await page.locator('#stat-helpful').filter({ hasText: '80%' }).waitFor();
    assert.equal(await page.locator('#stat-helpful-detail').innerText(), '4 of 5 responses rated it 4 or 5 out of 5.');
    await page.locator('#toggle-services').waitFor();
    const catalog = require('../campaigns.json');
    for (const link of await page.locator('[data-service-link]').all()) {
      const id = await link.getAttribute('data-service-link'); await link.click();
      assert.equal(await page.locator('#campaign-name').innerText(), catalog.find(item => item.id === id).title);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'campaign-name');
    }
    for (const counts of [[0,0,0,0], [1,1,1,1]]) {
      response = parseStatsResult(fixture(counts)); await openStatsPreview(); await page.locator('#stats-status').filter({ hasText: 'Updated' }).waitFor();
      assert.equal(await page.locator('#stat-supporters').innerText(), String(counts[0]));
      assert.equal(await page.locator('#stat-helpful').innerText(), '—');
    }
    httpStatus = 503; await openStatsPreview(); await page.locator('#stats-status').filter({ hasText: 'temporarily unavailable' }).waitFor();
    for (const id of ['supporters','actions','helpful']) assert.equal(await page.locator(`#stat-${id}`).innerText(), '—');
    await page.locator('#community').screenshot({ path: '/tmp/cfs-stats/community-desktop.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#community').screenshot({ path: '/tmp/cfs-stats/community-mobile.png' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    httpStatus = 200;
    await page.clock.install();
    await openStatsPreview(); await page.locator('#stats-status').filter({hasText:'Updated'}).waitFor();
    await page.locator('#community').scrollIntoViewIfNeeded();
    response = parseStatsResult(fixture([2,5,1,1]));
    await page.clock.fastForward(60000);
    await page.locator('#stat-actions').filter({hasText:'5'}).waitFor();
    await page.locator('#hero-title').scrollIntoViewIfNeeded();
    const beforeHidden = statsRequests;
    await page.clock.fastForward(120000);
    assert.equal(statsRequests, beforeHidden);
    const reentered = page.waitForResponse('**/api/stats');
    await page.locator('#community').scrollIntoViewIfNeeded();
    await reentered;
    assert.equal(statsRequests, beforeHidden + 1);
    console.log('PASS public stats: success, zero, small sample, unavailable, platform links, focus, mobile layout and visible-only automatic refresh');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
