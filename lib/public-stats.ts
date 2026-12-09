export type PublicStats = {
  status: 'ok';
  periodDays: 30;
  updatedAt: string;
  supporters: number;
  actions: number;
  helpful: number;
  responses: number;
};

export function parseStatsResult(value: unknown, now = Date.now()): PublicStats {
  const result = value as { results?: unknown[][]; columns?: string[]; error?: unknown; query_status?: { complete?: boolean } };
  if (!result || result.error || result.query_status?.complete === false || !Array.isArray(result.results) || result.results.length !== 1) throw new Error('Incomplete stats result');
  const columns = ['supporters', 'actions', 'helpful', 'responses', 'generated_at'];
  if (!Array.isArray(result.columns) || columns.some((name, index) => result.columns?.[index] !== name)) throw new Error('Unexpected stats columns');
  const [supporters, actions, helpful, responses, generatedAt] = result.results[0];
  if (![supporters, actions, helpful, responses].every(value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)) throw new Error('Invalid stats counts');
  if ((supporters as number) > (actions as number) || (helpful as number) > (responses as number)) throw new Error('Inconsistent stats counts');
  if (typeof generatedAt !== 'string') throw new Error('Missing stats timestamp');
  const timestamp = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(generatedAt) ? generatedAt : `${generatedAt.replace(' ', 'T')}Z`);
  if (!Number.isFinite(timestamp) || timestamp > now + 60000 || now - timestamp > 2 * 3600000) throw new Error('Stats result is stale');
  return { status: 'ok', periodDays: 30, updatedAt: new Date(timestamp).toISOString(), supporters: supporters as number, actions: actions as number, helpful: helpful as number, responses: responses as number };
}
