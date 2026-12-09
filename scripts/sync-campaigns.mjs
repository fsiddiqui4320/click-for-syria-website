import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const extensionSource = new URL('../../extension/src/shared/campaigns.ts', import.meta.url);
if (existsSync(extensionSource)) {
  const require = createRequire(new URL('../../extension/package.json', import.meta.url));
  const { buildSync } = require('esbuild');
  const output = buildSync({ entryPoints: [fileURLToPath(extensionSource)], bundle: true, platform: 'node', format: 'cjs', write: false });
  const module = { exports: {} };
  runInNewContext(output.outputFiles[0].text, { module, exports: module.exports });
  writeFileSync(new URL('campaigns.json', root), JSON.stringify(module.exports.campaigns, null, 2) + '\n');
}
const campaigns = JSON.parse(readFileSync(new URL('campaigns.json', root), 'utf8'));
const labels = { blocked: 'Restricted access', partial: 'Partial access', uncertain: 'Access uncertain', available: 'Reported available' };
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
if (!Array.isArray(campaigns) || campaigns.length === 0) throw new Error('Campaign catalog must not be empty.');
const catalog = campaigns.map(campaign => {
  if (!campaign.id || !campaign.service || !labels[campaign.status] || !campaign.sources?.length) throw new Error(`Incomplete campaign: ${campaign.id}`);
  const primarySource = { url: campaign.reportUrl };
  if (!primarySource.url.startsWith('https://')) throw new Error(`Invalid source: ${campaign.id}`);
  const action = campaign.recipient && campaign.emailSubject && campaign.emailBody ? 'Email draft available' : 'Community reports available';
  return `<article class="service-card" id="service-${escape(campaign.id)}" data-service="${escape(campaign.id)}"><div class="service-heading"><h3>${escape(campaign.service)}</h3><span class="access-status status-${campaign.status}">${labels[campaign.status]}</span></div><p class="service-summary">${escape(campaign.summary)}</p><p class="service-action">${action}</p><p class="service-date">Sources reviewed ${escape(campaign.checkedAt)}</p>${campaign.proactive === false ? '<p class="service-mode">Open from the extension menu; no automatic notice</p>' : ''}<a class="service-source" href="${escape(primarySource.url)}" target="_blank" rel="noopener noreferrer">Read community report</a><button class="service-details" type="button" data-campaign-id="${escape(campaign.id)}" hidden>Review ${escape(campaign.service)} details</button></article>`;
}).join('\n');
const file = new URL('index.html', root);
let html = readFileSync(file, 'utf8');
const marker = /<!-- catalog:start -->[\s\S]*?<!-- catalog:end -->/;
if (!marker.test(html)) throw new Error('Catalog markers are missing from index.html.');
html = html.replace(marker, `<!-- catalog:start -->\n${catalog}\n<!-- catalog:end -->`);
writeFileSync(file, html);
console.log(`Updated ${campaigns.length} service entries in ${fileURLToPath(file)}.`);
