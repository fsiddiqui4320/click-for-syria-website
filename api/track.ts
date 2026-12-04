import type { VercelRequest, VercelResponse } from '@vercel/node';

// Pilot 1.1.0 uses voluntary feedback and observed sessions, not remote telemetry.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(410).json({ ok: false, error: 'Usage collection is disabled for this pilot.' });
}
