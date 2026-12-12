const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const url = process.env.PILOT_URL || 'http://127.0.0.1:4173';
const output = process.env.EVIDENCE_DIR || '/tmp/cfs-usability';
fs.mkdirSync(output, { recursive: true });
const catalog = require('../campaigns.json');
const release = require('../extension-release.json');

async function checkFeedbackValidation() {
  const filename = path.join(root, 'api/feedback.ts');
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const sandbox = { exports, require: createRequire(filename), process: { env: {} }, Buffer, URL, console };
  vm.runInNewContext(code, sandbox, { filename });
  const schema = require('../feedback-schema.json');
  const input = { consentVersion: 'feedback-2026-12-08', submissionId: 'f986f978-79af-4e56-bb67-027c537cae13', answers: { [schema.questions.context.id]: 'unknown' }, release: 'unknown', context: 'unknown', source: 'website', createdAt: new Date().toISOString(), attempt: 1, outcome: 'I could not install the extension' };
  async function status(body) {
    let statusCode;
    await exports.default({ method: 'POST', headers: { origin: 'http://localhost', host: 'localhost', 'content-type': 'application/json' }, body }, { setHeader() {}, status(value) { statusCode = value; return this; }, json() {} });
    return statusCode;
  }
  // With no provider configuration, valid input reaches the 503 configuration guard.
  assert.equal(await status(input), 503);
  assert.equal(await status({ ...input, outcome: '' }), 400);
  assert.equal(await status({ ...input, consentVersion: undefined }), 400);
  console.log('PASS feedback API accepts outcome-only input and requires consent; no provider contacted');
}

(async () => {
  await checkFeedbackValidation();
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    const errors = []; const requests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => requests.push(r.url()));
    await page.goto(url);
    await page.locator('#toggle-services').waitFor();
    assert.equal(await page.locator('.service-card:visible').count(), 6);
    const flip = page.locator('#turn-letter');
    await flip.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#letter-back').getAttribute('aria-hidden'), 'false');
    await page.keyboard.press('Space');
    assert.equal(await flip.getAttribute('aria-expanded'), 'false');
    await page.getByRole('link', { name: 'Install the Chrome beta' }).click();
    assert.equal(new URL(page.url()).hash, '#install');
    assert.equal(await page.locator('.install-steps li').first().locator('a[download]').getAttribute('href'), release.download);
    assert.ok(await page.evaluate(() => document.querySelector('#install').offsetTop < document.querySelector('#services').offsetTop));
    await page.locator('#service-search').fill('Perplexity');
    assert.equal(await page.locator('.service-card:visible h3').innerText(), 'Perplexity');
    await page.locator('#service-search').fill('no-such-service');
    assert.equal(await page.locator('.service-card:visible').count(), 0);
    await page.locator('#service-search').fill('');
    assert.equal(await page.locator('.service-card:visible').count(), 6);
    await page.locator('#toggle-services').click();
    assert.equal(await page.locator('.service-card:visible').count(), catalog.length);
    for (const campaign of catalog) {
      await page.locator(`[data-campaign-id="${campaign.id}"]`).click();
      assert.equal(await page.locator('#campaign-name').innerText(), campaign.title);
      if (campaign.recipient && campaign.emailSubject && campaign.emailBody) {
        assert.ok((await page.locator('#campaign-recipient').innerText()).includes(campaign.recipient.email));
        assert.equal(await page.locator(`#service-${campaign.id} .service-action`).innerText(), 'Email draft available');
      }
      assert.equal(await page.locator('#campaign-sources li').count(), campaign.sources.length);
      assert.equal(await page.locator('#campaign-report').getAttribute('href'), campaign.reportUrl);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'campaign-name');
    }
    await page.locator('#toggle-services').click();
    assert.equal(await page.locator('.service-card:visible').count(), 6);
    console.log('PASS collapsed catalog, full search, expansion and all 25 service details');
    assert.ok(!requests.some(r => /posthog|\/api\/feedback|\/api\/track/.test(r)));

    await page.goto(url);
    await page.locator('#toggle-services').waitFor();
    assert.equal(await page.locator('#dismissal-question').isVisible(), false);
    assert.equal(await page.locator('#feedback-rating').isVisible(), false);
    await page.locator('#feedback-outcome').selectOption({ label: 'I dismissed or hid the notice' });
    assert.equal(await page.locator('#dismissal-question').isVisible(), true);
    await page.locator('#feedback-reason').selectOption('Bad timing');
    await page.locator('#feedback-outcome').selectOption({ label: 'I could not install the extension' });
    assert.equal(await page.locator('#feedback-reason').inputValue(), '');
    assert.equal(await page.locator('#dismissal-question').isVisible(), false);
    const submissions = [];
    await page.route('**/api/feedback', async route => {
      const data = route.request().postDataJSON(); submissions.push(data);
      await route.fulfill({ status: submissions.length === 1 ? 502 : 200, contentType: 'application/json', body: JSON.stringify(submissions.length === 1 ? { status: 'error', reason: 'Temporary failure. Retry or copy your feedback.' } : { status: 'accepted', submissionId: data.submissionId }) });
    });
    await page.locator('#send-feedback').click();
    assert.equal(submissions.length, 0);
    await page.locator('[name="feedbackConsent"]').check();
    await page.locator('#send-feedback').click();
    await page.getByRole('status').filter({ hasText: 'Temporary failure' }).waitFor();
    assert.equal(await page.locator('#feedback-outcome').inputValue(), 'I could not install the extension');
    await page.locator('#send-feedback').click();
    await page.getByRole('status').filter({ hasText: 'Your feedback was submitted' }).waitFor();
    assert.equal(submissions.length, 2);
    assert.equal(submissions[0].submissionId, submissions[1].submissionId);
    assert.equal(submissions[1].attempt, 2);
    assert.equal(submissions[1].consentVersion, 'feedback-2026-12-08');
    await page.locator('#new-feedback').click();
    assert.equal(await page.locator('[name="feedbackConsent"]').isChecked(), false);
    assert.equal(await page.locator('#feedback-outcome').inputValue(), '');
    assert.equal(await page.locator('#dismissal-question').isVisible(), false);
    console.log('PASS shorter feedback, conditional dismissal, consent, mocked failure/retry and reset');

    await page.goto(url);
    await page.locator('#toggle-services').waitFor();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to content');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: path.join(output, 'desktop.png'), fullPage: true });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}`);
    }
    await page.evaluate(() => document.documentElement.style.zoom = '2');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('PASS keyboard entry, responsive widths and 200% zoom');

    const mobile = await browser.newContext({ ...devices['iPhone 13'] });
    const phone = await mobile.newPage();
    await phone.goto(url); await phone.locator('.copy-install-link').first().waitFor();
    assert.equal(await phone.locator('[data-desktop-download]:visible, [data-desktop-install]:visible').count(), 0);
    const copyButton = await phone.locator('.copy-install-link').first().boundingBox();
    assert.ok(copyButton.y >= 0 && copyButton.y + copyButton.height <= phone.viewportSize().height);
    await phone.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.copiedLink = value; } } }));
    await phone.locator('.copy-install-link').first().click();
    assert.equal(await phone.evaluate(() => window.copiedLink), 'https://www.clickforsyria.com/#install');
    await phone.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } }));
    await phone.locator('.copy-install-link').first().click();
    assert.equal(await phone.locator('.install-link-fallback').first().isVisible(), true);
    await phone.goto(url); await phone.locator('#toggle-services').waitFor();
    await phone.locator('[data-service-link="github"]').click();
    assert.equal(await phone.locator('#service-github + #campaign h3').innerText(), catalog.find(row => row.id === 'github').title);
    await phone.locator('.back-to-index').click();
    assert.equal(await phone.locator('#campaign').isVisible(), false);
    assert.equal(await phone.evaluate(() => document.activeElement.dataset.campaignId), 'github');
    await phone.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true });
    await phone.locator('#feedback').screenshot({ path: path.join(output, 'mobile-feedback.png') });
    console.log('PASS mobile CTA, copy success and manual copy fallback');
    console.log('Mobile install position:', await phone.locator('#install').evaluate(e => Math.round(e.getBoundingClientRect().top + scrollY)));

    const plain = await browser.newContext({ javaScriptEnabled: false });
    const noJs = await plain.newPage(); await noJs.goto(url);
    assert.equal(await noJs.locator('.service-card:visible').count(), catalog.length);
    assert.equal(await noJs.locator('#product-preview img').isVisible(), true);
    assert.equal(await noJs.locator('#send-feedback').isDisabled(), true);
    const zip = await context.request.get(`${url}/${release.download}`);
    assert.equal(zip.status(), 200);
    assert.equal(require('node:crypto').createHash('sha256').update(await zip.body()).digest('hex'), require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, release.download))).digest('hex'));
    for (const asset of ['assets/figma-notice.png', 'assets/figma-draft.png', 'social-preview.png', 'privacy.html']) assert.equal((await context.request.get(`${url}/${asset}`)).status(), 200);
    assert.deepEqual(errors, []);
    console.log('PASS no-JavaScript content, release checksum, privacy and image assets; no runtime errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
