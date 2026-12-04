const feedbackForm = document.getElementById('feedback-form');
const feedbackText = document.getElementById('feedback-text');
const feedbackStatus = document.getElementById('feedback-status');
const copyFeedback = document.getElementById('copy-feedback');
const sendFeedback = document.getElementById('send-feedback');
const newFeedback = document.getElementById('new-feedback');
sendFeedback.disabled = false;
let feedbackSchema;
function loadFeedbackSchema() {
  feedbackSchema ||= fetch('feedback-schema.json').then(response => { if (!response.ok) throw new Error('The feedback form could not load. Try again, or copy your answers.'); return response.json(); }).catch(error => { feedbackSchema = undefined; throw error; });
  return feedbackSchema;
}
// A missing configuration must not break the evidence catalog or copy fallback.
loadFeedbackSchema().catch(() => undefined);
let submission;
let sending = false;
let accepted = false;

function updateFeedbackPreview() {
  if (sending || accepted) return;
  const data = new FormData(feedbackForm);
  const service = document.getElementById('feedback-service');
  feedbackText.value = [
    'Click for Syria pilot feedback', `Extension version: ${data.get('version')}`,
    `Service: ${service.selectedOptions[0]?.textContent || 'Not specified'}`,
    `Usefulness: ${data.get('rating') || 'Not answered'}`, `Dismissal reason: ${data.get('reason') || 'Not answered'}`,
    `What happened: ${data.get('outcome') || 'Not answered'}`, `Session: ${data.get('context')}`, `Encounter: ${data.get('repeat')}`,
    '', String(data.get('note') || '').trim(),
  ].join('\n');
  if (!sending && !accepted) feedbackStatus.textContent = '';
}
function freezeForm(value) {
  feedbackForm.querySelectorAll('input, select, textarea:not([readonly])').forEach(field => { field.disabled = value; });
  sendFeedback.disabled = value;
}
feedbackForm.addEventListener('input', updateFeedbackPreview);
feedbackForm.addEventListener('change', updateFeedbackPreview);
feedbackForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending || accepted) return;
  const data = new FormData(feedbackForm);
  if (!data.get('rating') && !data.get('reason') && !String(data.get('note') || '').trim()) {
    feedbackStatus.textContent = 'Choose a rating, add a reason, or write a short note.';
    document.getElementById('feedback-rating').focus(); return;
  }
  sending = true; freezeForm(true); sendFeedback.textContent = 'Sending…'; feedbackStatus.textContent = 'Sending your feedback…';
  try {
    const schema = await loadFeedbackSchema();
    const answers = { [schema.questions.context.id]: String(data.get('context')) };
    if (data.get('rating')) answers[schema.questions.usefulness.id] = String(data.get('rating'));
    if (data.get('reason')) answers[schema.questions.reason.id] = String(data.get('reason'));
    if (String(data.get('note') || '').trim()) answers[schema.questions.text.id] = String(data.get('note')).trim();
    const fields = { answers, campaignId: String(data.get('service')) || undefined, release: String(data.get('version')), context: String(data.get('context')), source: 'website', outcome: String(data.get('outcome')) || undefined, encounter: String(data.get('repeat')) };
    const fingerprint = JSON.stringify(fields);
    if (!submission || submission.fingerprint !== fingerprint) submission = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), attempt: 0, fingerprint };
    submission.attempt++;
    const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(14000), body: JSON.stringify({ ...fields, submissionId: submission.id, createdAt: submission.createdAt, attempt: submission.attempt }) });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 'accepted' || result.submissionId !== submission.id) throw new Error(result?.reason || 'Delivery was not confirmed. Your answers remain here; retry or copy them.');
    accepted = true;
    feedbackStatus.textContent = `PostHog accepted your feedback for Faris. Thank you. Reference: ${submission.id}`;
    newFeedback.hidden = false;
  } catch (error) {
    feedbackStatus.textContent = error.name === 'TimeoutError' || error.name === 'TypeError' ? 'Delivery could not be confirmed. Keep this page open to retry with the same reference, or copy your feedback.' : error.message;
  } finally {
    sending = false; freezeForm(accepted); sendFeedback.textContent = accepted ? 'Feedback accepted' : 'Send feedback';
  }
});
newFeedback.addEventListener('click', () => {
  accepted = false; submission = undefined; feedbackForm.reset(); freezeForm(false); newFeedback.hidden = true; sendFeedback.textContent = 'Send feedback'; updateFeedbackPreview(); document.getElementById('feedback-rating').focus();
});
copyFeedback.addEventListener('click', async () => {
  if (copyFeedback.disabled) return;
  copyFeedback.disabled = true;
  try {
    await navigator.clipboard.writeText(feedbackText.value);
    feedbackStatus.textContent = 'Feedback copied. You can email it to faris@siddiqui.md. Copying does not send it; email shares your address with Faris.';
  } catch {
    document.querySelector('.feedback-preview').open = true; feedbackText.focus(); feedbackText.select();
    feedbackStatus.textContent = 'Clipboard access is unavailable. The feedback text is selected; use your browser’s Copy command.';
  } finally { copyFeedback.disabled = false; }
});
updateFeedbackPreview();

const preview = document.querySelector('#product-preview img');
function showPreview() {
  document.getElementById('product-preview').hidden = false;
  document.getElementById('journey-fallback').hidden = true;
}
preview.addEventListener('load', showPreview);
if (preview.complete && preview.naturalWidth > 0) showPreview();

// The catalog is bundled with the release. This request sends no usage or feedback data.
const statusLabels = { blocked: 'Restricted access', partial: 'Partial access', uncertain: 'Access uncertain', available: 'Reported available' };

function showCampaign(campaign, moveFocus = false) {
  const emailAvailable = Boolean(campaign.recipient && campaign.emailSubject && campaign.emailBody);
  const fields = {
    'campaign-name': campaign.title,
    'campaign-summary': campaign.summary,
    'campaign-request': campaign.request,
    'campaign-contact-label': emailAvailable ? 'The recipient' : 'The available action',
    'campaign-recipient': emailAvailable
      ? `${campaign.recipient.name} (${campaign.recipient.email}). ${campaign.recipient.reason}`
      : 'No verified email recipient is included for this service. Open its access-report route to review existing reports and contribute relevant information.',
    'campaign-checked': campaign.checkedAt,
    'campaign-status': `${statusLabels[campaign.status] || 'Access uncertain'}. Evidence updated ${campaign.evidenceUpdatedAt || campaign.checkedAt}.`,
    'campaign-limit': campaign.limitations,
  };
  for (const [id, value] of Object.entries(fields)) {
    if (typeof value === 'string') document.getElementById(id).textContent = value;
  }
  const sourceList = document.getElementById('campaign-sources');
  sourceList.replaceChildren();
  for (const source of campaign.sources) {
    if (new URL(source.url).protocol !== 'https:') continue;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = source.url;
    link.textContent = source.label;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    sourceList.append(item);
  }
  const report = document.getElementById('campaign-report');
  report.href = campaign.reportUrl;
  report.textContent = `Open ${campaign.service} access reports`;
  if (moveFocus && !sending && !accepted) {
    document.getElementById('feedback-service').value = campaign.id;
    updateFeedbackPreview();
  }
  document.querySelectorAll('[data-campaign-id]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.campaignId === campaign.id));
  });
  if (moveFocus) {
    document.getElementById('campaign-name').focus({ preventScroll: true });
    document.getElementById('campaign-detail').scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
}

async function loadCampaigns() {
  try {
    const response = await fetch('campaigns.json');
    if (!response.ok) throw new Error('Catalog unavailable');
    const campaigns = await response.json();
    if (!Array.isArray(campaigns) || campaigns.length === 0) throw new Error('Catalog is empty');
    const serviceSelect = document.getElementById('feedback-service');
    const search = document.getElementById('service-search');
    document.getElementById('coverage-search').hidden = false;
    function filterServices() {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      document.querySelectorAll('.service-card').forEach(card => {
        const matches = card.textContent.toLowerCase().includes(query);
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('service-match-count').textContent = visible
        ? `${visible} of ${campaigns.length} services shown`
        : 'No services match. Try a different name or clear the search.';
    }
    search.addEventListener('input', filterServices);
    filterServices();
    for (const campaign of campaigns) {
      const option = document.createElement('option');
      option.value = campaign.id;
      option.textContent = campaign.service;
      serviceSelect.append(option);
    }
    document.querySelectorAll('[data-campaign-id]').forEach(button => {
      const campaign = campaigns.find(item => item.id === button.dataset.campaignId);
      if (!campaign) return;
      button.hidden = false;
      button.setAttribute('aria-controls', 'campaign-detail');
      button.addEventListener('click', () => showCampaign(campaign, true));
    });
    showCampaign(campaigns[0]);

  } catch {
    // The checked-in service sources, installation instructions, and feedback still work.
  }
}
loadCampaigns();
