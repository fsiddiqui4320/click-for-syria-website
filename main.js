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
    'Click for Syria pilot feedback', `Extension version: ${document.getElementById('feedback-version').selectedOptions[0].textContent}`,
    `Service: ${service.selectedOptions[0]?.textContent || 'Not specified'}`,
    `Usefulness: ${data.get('rating') || 'Not answered'}`, `Dismissal reason: ${data.get('reason') || 'Not answered'}`,
    `What happened: ${data.get('outcome') ? document.getElementById('feedback-outcome').selectedOptions[0].textContent : 'Not answered'}`, `Test context: ${document.getElementById('feedback-context').selectedOptions[0].textContent}`, `Previous notices: ${document.getElementById('feedback-repeat').selectedOptions[0].textContent}`,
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
  const consentVersion = data.get('feedbackConsent');
  if (consentVersion !== 'feedback-2026-12-08') {
    feedbackStatus.textContent = 'Please review the feedback sharing choice before sending.';
    return;
  }
  if (!data.get('outcome') && !data.get('rating') && !data.get('reason') && !String(data.get('note') || '').trim()) {
    feedbackStatus.textContent = 'Choose what happened or write a short note.';
    document.getElementById('feedback-outcome').focus(); return;
  }
  sending = true; freezeForm(true); sendFeedback.textContent = 'Sending…'; feedbackStatus.textContent = 'Sending your feedback…';
  try {
    const schema = await loadFeedbackSchema();
    const answers = { [schema.questions.context.id]: String(data.get('context')) };
    if (data.get('rating')) answers[schema.questions.usefulness.id] = String(data.get('rating'));
    if (data.get('reason')) answers[schema.questions.reason.id] = String(data.get('reason'));
    if (String(data.get('note') || '').trim()) answers[schema.questions.text.id] = String(data.get('note')).trim();
    const fields = { consentVersion, answers, campaignId: String(data.get('service')) || undefined, release: String(data.get('version')), context: String(data.get('context')), source: 'website', outcome: String(data.get('outcome')) || undefined, encounter: String(data.get('repeat')) };
    const fingerprint = JSON.stringify(fields);
    if (!submission || submission.fingerprint !== fingerprint) submission = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), attempt: 0, fingerprint };
    submission.attempt++;
    const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(14000), body: JSON.stringify({ ...fields, submissionId: submission.id, createdAt: submission.createdAt, attempt: submission.attempt }) });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 'accepted' || result.submissionId !== submission.id) throw new Error(result?.reason || 'Delivery was not confirmed. Your answers remain here; retry or copy them.');
    accepted = true;
    feedbackStatus.textContent = `Your feedback was submitted. Thank you for helping improve Click for Syria. Reference: ${submission.id}`;
    newFeedback.hidden = false;
  } catch (error) {
    feedbackStatus.textContent = error.name === 'TimeoutError' || error.name === 'TypeError' ? 'Delivery could not be confirmed. Keep this page open to retry with the same reference, or copy your feedback.' : error.message;
  } finally {
    sending = false; freezeForm(accepted); sendFeedback.textContent = accepted ? 'Feedback accepted' : 'Send feedback';
  }
});
newFeedback.addEventListener('click', () => {
  accepted = false; submission = undefined; feedbackForm.reset(); updateDismissalQuestion(); freezeForm(false); newFeedback.hidden = true; sendFeedback.textContent = 'Send feedback'; updateFeedbackPreview(); document.getElementById('feedback-outcome').focus();
});
copyFeedback.addEventListener('click', async () => {
  if (copyFeedback.disabled) return;
  copyFeedback.disabled = true;
  try {
    await navigator.clipboard.writeText(feedbackText.value);
    feedbackStatus.textContent = 'Feedback copied. You can email it to faris@siddiqui.md. Copying does not send it; email shares your address with Click for Syria.';
  } catch {
    document.querySelector('.feedback-preview').open = true; feedbackText.focus(); feedbackText.select();
    feedbackStatus.textContent = 'Clipboard access is unavailable. The feedback text is selected; use your browser’s Copy command.';
  } finally { copyFeedback.disabled = false; }
});
updateFeedbackPreview();

const dismissalQuestion = document.getElementById('dismissal-question');
function updateDismissalQuestion() {
  const relevant = document.getElementById('feedback-outcome').value === 'I dismissed or hid the notice';
  dismissalQuestion.hidden = !relevant;
  if (!relevant) document.getElementById('feedback-reason').value = '';
  updateFeedbackPreview();
}
document.getElementById('feedback-outcome').addEventListener('change', updateDismissalQuestion);
updateDismissalQuestion();

const mobileDevice = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (mobileDevice) {
  document.querySelectorAll('[data-desktop-install], [data-desktop-download]').forEach(link => { link.hidden = true; });
  document.querySelectorAll('.mobile-install').forEach(panel => { panel.hidden = false; });
}
for (const button of document.querySelectorAll('.copy-install-link')) {
  button.addEventListener('click', async () => {
    const panel = button.closest('.mobile-install');
    const fallback = panel.querySelector('.install-link-fallback');
    const status = panel.querySelector('.copy-link-status');
    try {
      await navigator.clipboard.writeText(fallback.value);
      status.textContent = 'Link copied. Open it in Chrome on your computer.';
      fallback.hidden = true;
    } catch {
      fallback.hidden = false;
      fallback.focus(); fallback.select();
      status.textContent = 'Select and copy this link, then open it on your computer.';
    }
  });
}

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
      : 'No checked email contact is included. Read the community reports, or add your experience if you have used the service from Syria.',
    'campaign-checked': campaign.checkedAt,
    'campaign-status': `${statusLabels[campaign.status] || 'Access uncertain'}. Evidence updated ${campaign.evidenceUpdatedAt || campaign.checkedAt}.`,
    'campaign-limit': campaign.limitations,
  };
  for (const [id, value] of Object.entries(fields)) {
    if (typeof value === 'string') document.getElementById(id).textContent = value;
  }
  document.getElementById('campaign-mode').hidden = campaign.proactive !== false;
  document.querySelector('.campaign-notes').open = false;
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
  report.textContent = `Read ${campaign.service} community reports`;
  if (moveFocus && !sending && !accepted) {
    document.getElementById('feedback-service').value = campaign.id;
    updateFeedbackPreview();
  }
  document.querySelectorAll('[data-campaign-id]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.campaignId === campaign.id));
  });
  if (moveFocus) {
    document.getElementById('campaign-name').focus({ preventScroll: true });
    const detail = document.getElementById('campaign-detail');
    if (detail.getBoundingClientRect().top < 0 || detail.getBoundingClientRect().bottom > innerHeight) {
      detail.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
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
    const toggle = document.getElementById('toggle-services');
    const cards = [...document.querySelectorAll('.service-card')];
    for (const card of cards) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const mark = document.createElementNS(icon.namespaceURI, 'use');
      mark.setAttribute('href', 'assets/services.svg#' + card.dataset.service);
      icon.setAttribute('width', '24');
      icon.setAttribute('height', '24');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(mark);
      card.querySelector('h3').prepend(icon);
    }
    const directory = document.querySelector('.directory');
    const detailPane = document.getElementById('campaign');
    const list = document.getElementById('coverage-list');
    const narrow = matchMedia('(max-width: 800px)');
    const initialCount = 6;
    let selected;
    function placeReader() {
      if (!selected) return;
      const row = document.getElementById('service-' + selected.id);
      if (narrow.matches) row.after(detailPane);
      else directory.append(detailPane);
    }
    narrow.addEventListener('change', () => {
      if (selected) placeReader();
      else filterServices();
    });

    function readReport(campaign, focus = false) {
      selected = campaign;
      detailPane.hidden = !campaign;
      if (!campaign) {
        document.querySelector('.service-details[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        return;
      }
      placeReader();
      showCampaign(campaign, focus);
    }
    let expanded = false;
    function filterServices() {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      cards.forEach((card, index) => {
        const matches = query ? card.textContent.toLowerCase().includes(query) : expanded || index < initialCount;
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('service-match-count').textContent = visible
        ? (query ? `${visible} ${visible === 1 ? 'match' : 'matches'}` : `${visible} of ${campaigns.length} services shown`)
        : 'No services match. Try a different name or clear the search.';
      const current = cards.find(card => !card.hidden && card.dataset.service === selected?.id);
      if (!current) {
        const first = cards.find(card => !card.hidden);
        readReport(narrow.matches ? null : campaigns.find(item => item.id === first?.dataset.service));
      }
      list.scrollTop = 0;
      toggle.hidden = Boolean(query) || cards.length <= initialCount;
      toggle.textContent = expanded ? 'Show fewer services' : `Show all ${campaigns.length} services`;
      toggle.setAttribute('aria-expanded', String(expanded));
    }
    search.addEventListener('input', filterServices);
    toggle.addEventListener('click', () => {
      expanded = !expanded;
      filterServices();
      if (!expanded) search.focus({ preventScroll: true });
      (expanded ? cards[initialCount] : search).scrollIntoView({ block: 'nearest', behavior: 'instant' });
      if (expanded) cards[initialCount].querySelector('button').focus({ preventScroll: true });
    });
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
      button.addEventListener('click', () => {
        if (narrow.matches && selected === campaign) readReport(null);
        else readReport(campaign, true);
      });
    });
    function openFromLink(campaign) {
      search.value = '';
      expanded = cards.findIndex(card => card.dataset.service === campaign.id) >= initialCount;
      filterServices();
      readReport(campaign, true);
      if (!narrow.matches) list.scrollTop = document.getElementById('service-' + campaign.id).offsetTop;
    }
    document.querySelectorAll('[data-service-link]').forEach(link => {
      const campaign = campaigns.find(item => item.id === link.dataset.serviceLink);
      if (!campaign) return;
      link.addEventListener('click', event => {
        event.preventDefault();
        openFromLink(campaign);
      });
    });
    document.querySelector('.back-to-index').addEventListener('click', () => {
      const button = document.querySelector('.service-details[aria-pressed="true"]');
      if (narrow.matches) {
        readReport(null);
      }
      button.focus();
    });
    directory.classList.add('interactive');
    const linked = campaigns.find(item => location.hash === '#service-' + item.id);
    if (linked) openFromLink(linked);
    else filterServices();
  } catch {
    // The checked-in service sources, installation instructions, and feedback still work.
  }
}
loadCampaigns();

let statsLoading = false;
let statsLastAttempt = 0;
async function loadCommunityStats() {
  if (statsLoading) return;
  statsLoading = true;
  statsLastAttempt = Date.now();
  const status = document.getElementById('stats-status');
  if (document.getElementById('stat-actions').textContent === '—') status.textContent = 'Loading community totals…';
  try {
    const response = await fetch('/api/stats', { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Stats unavailable');
    const stats = await response.json();
    const updated = Date.parse(stats.updatedAt);
    const counts = [stats.supporters, stats.actions, stats.helpful, stats.responses];
    if (stats.status !== 'ok' || stats.periodDays !== 30 || !counts.every(value => Number.isSafeInteger(value) && value >= 0) || stats.supporters > stats.actions || stats.helpful > stats.responses || !Number.isFinite(updated) || Date.now() - updated > 2 * 3600000 || updated > Date.now() + 60000) throw new Error('Invalid stats');
    const number = new Intl.NumberFormat('en-US');
    document.getElementById('stat-supporters').textContent = number.format(stats.supporters);
    document.getElementById('stat-actions').textContent = number.format(stats.actions);
    document.getElementById('stat-helpful').textContent = stats.responses >= 5 ? `${Math.round(stats.helpful / stats.responses * 100)}%` : '—';
    document.getElementById('stat-helpful-detail').textContent = stats.responses === 0
      ? 'No ratings yet. Share your experience below.'
      : stats.responses < 5 ? `${number.format(stats.responses)} ${stats.responses === 1 ? 'rating' : 'ratings'} so far. Percentage appears after 5 ratings.`
      : `${number.format(stats.helpful)} of ${number.format(stats.responses)} responses rated it 4 or 5 out of 5.`;
    status.textContent = `Updated ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(updated)}.`;
  } catch {
    status.textContent = 'Community totals are temporarily unavailable. Please check back later.';
  } finally {
    statsLoading = false;
  }
}
loadCommunityStats();

function refreshVisibleStats() {
  const bounds = document.getElementById('community').getBoundingClientRect();
  if (!document.hidden && bounds.bottom > 0 && bounds.top < window.innerHeight && Date.now() - statsLastAttempt >= 60000) void loadCommunityStats();
}
setInterval(refreshVisibleStats, 60000);
document.addEventListener('visibilitychange', refreshVisibleStats);
new IntersectionObserver(refreshVisibleStats).observe(document.getElementById('community'));

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.getElementById('navigation');
function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}
menuToggle.hidden = false;
menuToggle.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
navigation.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menuToggle.focus();
  }
});

const previewToggle = document.getElementById('preview-toggle');
const letter = document.getElementById('sample-letter');
previewToggle.hidden = false;
previewToggle.addEventListener('click', () => {
  const editing = letter.hidden;
  document.getElementById('preview-notice').hidden = editing;
  letter.hidden = !editing;
  previewToggle.setAttribute('aria-expanded', String(editing));
  previewToggle.textContent = editing ? 'Back to notice' : 'Try the draft';
  if (editing) document.getElementById('sample-body').focus({ preventScroll: true });
});

const turnLetter = document.getElementById('turn-letter');
const letterBack = document.getElementById('letter-back');
turnLetter.hidden = false;
turnLetter.addEventListener('click', () => {
  const reading = turnLetter.getAttribute('aria-expanded') === 'false';
  turnLetter.setAttribute('aria-expanded', String(reading));
  turnLetter.querySelector('span').textContent = reading ? 'See the stamp' : 'Read a sample letter';
  const faces = document.querySelector('.postcard-faces');
  if (faces.getBoundingClientRect().top < 0 || turnLetter.getBoundingClientRect().bottom > innerHeight) {
    faces.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  letterBack.setAttribute('aria-hidden', String(!reading));
  document.querySelector('.stamp').setAttribute('aria-hidden', String(reading));
});
