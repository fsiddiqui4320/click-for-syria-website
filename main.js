const feedbackForm = document.getElementById('feedback-form');
const feedbackText = document.getElementById('feedback-text');
const feedbackStatus = document.getElementById('feedback-status');
const copyFeedback = document.getElementById('copy-feedback');

function updateFeedbackPreview() {
  const data = new FormData(feedbackForm);
  feedbackText.value = [
    'Click for Syria pilot feedback',
    'Version: 1.1.1',
    '',
    `How far I got: ${data.get('outcome')}`,
    `Session: ${data.get('context')}`,
    '',
    'What got in my way:',
    String(data.get('obstacle') || '(not provided)').trim(),
    '',
    'What was unclear or could work better:',
    String(data.get('unclear') || '(not provided)').trim(),
  ].join('\n');
  feedbackStatus.textContent = '';
}

feedbackForm.addEventListener('input', updateFeedbackPreview);
feedbackForm.addEventListener('change', updateFeedbackPreview);
feedbackForm.addEventListener('submit', (event) => {
  event.preventDefault();
  updateFeedbackPreview();
  feedbackStatus.textContent = 'Your email app was requested. Review and send there. If it did not open, copy the feedback below and email faris@siddiqui.md.';
  window.location.href = `mailto:faris@siddiqui.md?subject=${encodeURIComponent('Click for Syria 1.1.1 feedback')}&body=${encodeURIComponent(feedbackText.value)}`;
});

copyFeedback.addEventListener('click', async () => {
  if (copyFeedback.disabled) return;
  copyFeedback.disabled = true;
  try {
    await navigator.clipboard.writeText(feedbackText.value);
    feedbackStatus.textContent = 'Feedback copied. Paste it into an email to faris@siddiqui.md. Nothing has been sent.';
  } catch {
    feedbackText.focus();
    feedbackText.select();
    feedbackStatus.textContent = 'Clipboard access is unavailable. The feedback text is selected; use your browser’s Copy command and paste it into an email to faris@siddiqui.md.';
  } finally {
    copyFeedback.disabled = false;
  }
});
updateFeedbackPreview();

const preview = document.querySelector('#product-preview img');
function showPreview() {
  document.getElementById('product-preview').hidden = false;
  document.getElementById('journey-fallback').hidden = true;
}
preview.addEventListener('load', showPreview);
if (preview.complete && preview.naturalWidth > 0) showPreview();

// Campaign details are maintained with the packaged extension, not sourced from visitor data.
async function loadCampaign() {
  try {
    const response = await fetch('campaign.json');
    if (!response.ok) return;
    const campaign = await response.json();
    const fields = {
      'campaign-name': campaign.title,
      'campaign-summary': campaign.summary,
      'campaign-request': campaign.request,
      'campaign-recipient': campaign.recipient ? `${campaign.recipient.name} (${campaign.recipient.email}). ${campaign.recipient.reason}` : null,
      'campaign-checked': campaign.checkedAt,
      'campaign-limit': campaign.limitations,
    };
    for (const [id, value] of Object.entries(fields)) {
      if (typeof value === 'string' && value) document.getElementById(id).textContent = value;
    }
    const sourceList = document.getElementById('campaign-sources');
    sourceList.replaceChildren();
    for (const source of campaign.sources || []) {
      const url = new URL(source.url);
      if (url.protocol !== 'https:') continue;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = url.href;
      link.textContent = source.label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      item.append(link);
      sourceList.append(item);
    }
    if (campaign.serviceUrl && new URL(campaign.serviceUrl).protocol === 'https:') {
      const visitLink = document.getElementById('campaign-visit');
      visitLink.href = campaign.serviceUrl;
      visitLink.textContent = `Visit ${campaign.service || 'the campaign service'}`;
      visitLink.target = '_blank';
      visitLink.rel = 'noopener noreferrer';
    }
    if (campaign.permissionsCopy) document.getElementById('permissions-copy').textContent = campaign.permissionsCopy;
  } catch {
    // The installation and feedback instructions remain available if campaign details cannot load.
  }
}
loadCampaign();
