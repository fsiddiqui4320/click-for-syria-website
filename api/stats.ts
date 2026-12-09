import type { VercelRequest, VercelResponse } from '@vercel/node';
import { parseStatsResult } from '../lib/public-stats';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ status: 'unavailable' });
  }
  const key = process.env.POSTHOG_STATS_API_KEY;
  const project = process.env.POSTHOG_STATS_PROJECT_ID;
  const host = process.env.POSTHOG_STATS_HOST || 'https://us.posthog.com';
  const endpoint = process.env.POSTHOG_STATS_ENDPOINT || 'cfs-public-community-stats';
  if (!key || !project || !/^\d+$/.test(project) || !['https://us.posthog.com', 'https://eu.posthog.com'].includes(host) || !/^[a-z0-9-]+$/.test(endpoint)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ status: 'unavailable' });
  }
  try {
    const response = await fetch(`${host}/api/projects/${project}/endpoints/${endpoint}/run/`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: 'force' }), redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Stats provider unavailable');
    const stats = parseStatsResult(await response.json());
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60');
    return res.status(200).json(stats);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ status: 'unavailable' });
  }
}
