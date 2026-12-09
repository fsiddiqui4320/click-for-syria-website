import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash } from 'node:crypto';
import schema from '../feedback-schema.json';
import campaigns from '../campaigns.json';

type Input = { consentVersion: 'feedback-2026-12-08'; submissionId: string; answers: Record<string, string>; campaignId?: string; release: string; context: string; source: 'website'; createdAt: string; attempt: number; outcome?: string; encounter?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const surveyIdentifier = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const knownServices = new Set(campaigns.map(campaign => campaign.id));
const rates = new Map<string, { count: number; expires: number }>();
const accepted = new Map<string, { fingerprint: string; expires: number }>();
const HOUR = 60 * 60 * 1000;
let hour = { count: 0, expires: 0 };

function validInput(value: unknown): value is Input {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const input = value as Input;
  if (Object.keys(input).some(key => !['consentVersion', 'submissionId', 'answers', 'campaignId', 'release', 'context', 'source', 'createdAt', 'attempt', 'outcome', 'encounter'].includes(key))) return false;
  if (typeof input.submissionId !== 'string' || !uuid.test(input.submissionId)) return false;
  if (input.consentVersion !== 'feedback-2026-12-08') return false;
  if (input.source !== 'website' || typeof input.release !== 'string' || !/^(?:\d+\.\d+\.\d+|unknown)$/.test(input.release) || input.release.length > 24) return false;
  if (input.campaignId !== undefined && !knownServices.has(input.campaignId)) return false;
  if (!schema.contexts.includes(input.context)) return false;
  if (typeof input.createdAt !== 'string' || !Number.isFinite(Date.parse(input.createdAt)) || Math.abs(Date.now() - Date.parse(input.createdAt)) > 7 * 24 * HOUR) return false;
  if (!Number.isInteger(input.attempt) || input.attempt < 1 || input.attempt > 20) return false;
  if (input.outcome !== undefined && (typeof input.outcome !== 'string' || input.outcome.length > 160)) return false;
  if (input.encounter !== undefined && !['unknown', 'first', 'repeat', 'no-notice'].includes(input.encounter)) return false;
  const answers = input.answers;
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return false;
  const questions = schema.questions;
  const keys = Object.values(questions).map(question => question.id);
  if (Object.entries(answers).some(([key, answer]) => !keys.includes(key) || typeof answer !== 'string')) return false;
  const rating = answers[questions.usefulness.id];
  const text = answers[questions.text.id];
  const reason = answers[questions.reason.id];
  if (rating !== undefined && !/^[1-5]$/.test(rating)) return false;
  if (text !== undefined && (!text.trim() || text.length > schema.maxTextLength)) return false;
  if (reason !== undefined && !schema.reasons.includes(reason)) return false;
  if (answers[questions.context.id] !== input.context) return false;
  return Boolean(rating || text?.trim() || reason || input.outcome?.trim());
}

function sameOrigin(req: VercelRequest) {
  try {
    const origin = new URL(String(req.headers.origin || ''));
    return origin.host === req.headers.host && (origin.protocol === 'https:' || (origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)));
  } catch { return false; }
}

// These are bounded, best-effort warm-instance guards, not a durable distributed rate limit.
function admit(req: VercelRequest) {
  const now = Date.now();
  for (const [key, item] of rates) if (item.expires <= now) rates.delete(key);
  for (const [key, item] of accepted) if (item.expires <= now) accepted.delete(key);
  if (hour.expires <= now) hour = { count: 0, expires: now + HOUR };
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const key = createHash('sha256').update(ip).digest('hex');
  const rate = rates.get(key) || { count: 0, expires: now + 10 * 60 * 1000 };
  if (rate.count >= 10 || hour.count >= 200 || rates.size >= 1000) return false;
  rates.set(key, { ...rate, count: rate.count + 1 }); hour.count++;
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ status: 'error', reason: 'Use the feedback form to submit an answer.' }); }
  if (!sameOrigin(req)) return res.status(403).json({ status: 'error', reason: 'Please send feedback from the Click for Syria website.' });
  if (String(req.headers['content-type']).toLowerCase().split(';')[0].trim() !== 'application/json') return res.status(415).json({ status: 'error', reason: 'Expected a JSON feedback form.' });
  if (Number(req.headers['content-length'] || 0) > 12000) return res.status(413).json({ status: 'error', reason: 'Feedback is too long.' });
  let input: unknown;
  try { input = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { return res.status(400).json({ status: 'error', reason: 'The feedback form could not be read.' }); }
  if (Buffer.byteLength(JSON.stringify(input) || '') > 12000 || !validInput(input)) return res.status(400).json({ status: 'error', reason: 'Reload the form if needed, check your feedback and confirm the sharing choice.' });
  const token = process.env.POSTHOG_PROJECT_TOKEN;
  const surveyId = process.env.POSTHOG_SURVEY_ID;
  const host = process.env.POSTHOG_HOST || 'https://us.i.posthog.com';
  if (!token?.startsWith('phc_') || !surveyId || !surveyIdentifier.test(surveyId) || !['https://us.i.posthog.com', 'https://eu.i.posthog.com'].includes(host)) return res.status(503).json({ status: 'error', reason: 'Saved feedback is not configured yet. Copy your feedback or try again later.' });
  const fingerprint = createHash('sha256').update(JSON.stringify({ answers: input.answers, campaignId: input.campaignId, release: input.release, context: input.context, outcome: input.outcome, encounter: input.encounter })).digest('hex');
  const prior = accepted.get(input.submissionId);
  if (prior && prior.expires > Date.now()) {
    if (prior.fingerprint !== fingerprint) return res.status(409).json({ status: 'error', reason: 'This feedback reference was already used. Start a new response.' });
    return res.status(200).json({ status: 'accepted', submissionId: input.submissionId });
  }
  if (!admit(req)) { res.setHeader('Retry-After', '600'); return res.status(429).json({ status: 'error', retryable: true, reason: 'Too many attempts. Your answers remain on this page. Try again in ten minutes.' }); }
  const properties: Record<string, unknown> = {
    $survey_id: surveyId, $survey_iteration: 0, $survey_submission_id: input.submissionId,
    $survey_completed: true, $geoip_disable: true, $survey_questions: Object.values(schema.questions),
    consent_notice_version: input.consentVersion, source: 'website', extension_version: input.release, service_id: input.campaignId?.split('-syria-')[0] || 'unspecified', campaign_id: input.campaignId || 'unspecified',
    campaign_version: campaigns.find(campaign => campaign.id === input.campaignId)?.evidenceUpdatedAt || 'unknown', catalog_version: '2026-12-04',
    context: input.context, environment: input.context === 'internal-qa' ? 'qa' : 'pilot',
    ...(input.outcome ? { outcome: input.outcome } : {}), ...(input.encounter ? { encounter: input.encounter } : {}),
  };
  for (const [key, answer] of Object.entries(input.answers)) properties[`$survey_response_${key}`] = answer;
  const now = new Date().toISOString();
  try {
    const upstream = await fetch(`${host}/i/v1/analytics/events`, {
      method: 'POST', signal: AbortSignal.timeout(10000), headers: {
        Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'click-for-syria-feedback/1.3.0',
        'PostHog-Sdk-Info': 'click-for-syria-feedback/1.3.0', 'PostHog-Request-Id': input.submissionId,
        'PostHog-Attempt': String(input.attempt), 'PostHog-Request-Timestamp': now,
      },
      body: JSON.stringify({ created_at: input.createdAt, batch: [{ event: 'survey sent', uuid: input.submissionId, distinct_id: `feedback:${input.submissionId}`, timestamp: input.createdAt, options: { process_person_profile: false }, properties }] }),
    });
    const result = await upstream.json().catch(() => null) as { results?: Record<string, { result?: string }> } | null;
    const outcome = result?.results?.[input.submissionId.toLowerCase()]?.result;
    if (upstream.ok && ['ok', 'warning'].includes(outcome || '')) {
      if (accepted.size >= 1000) accepted.delete(accepted.keys().next().value!);
      accepted.set(input.submissionId, { fingerprint, expires: Date.now() + HOUR });
      return res.status(200).json({ status: 'accepted', submissionId: input.submissionId });
    }
    const retryable = [404, 408, 429, 500, 502, 503, 504].includes(upstream.status) || outcome === 'retry';
    return res.status(502).json({ status: 'error', retryable, reason: retryable ? 'The feedback service is temporarily unavailable. Your answers remain here; try again.' : 'The feedback service did not accept this response. Copy it below or try again later.' });
  } catch {
    return res.status(502).json({ status: 'error', retryable: true, reason: 'Delivery could not be confirmed. Your answers remain here. Retry uses the same feedback reference.' });
  }
}
