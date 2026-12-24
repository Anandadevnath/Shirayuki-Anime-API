// Response cleanup shared by the hianime and anikoto controllers: drops
// scraper-internal keys and empty values so every endpoint returns only data
// a client can use. Applied at the response boundary; scrapers keep the
// fields they need internally (e.g. sources still reads data.referer).
const DROP_KEYS = new Set(['source', 'heading', 'hash', 'referer']);

// 0 here means "unknown" upstream, not a real count/score.
const isEmptyZero = (key, value) => value === 0 && (key === 'total' || key === 'rating');

export const slim = (value) => {
  if (Array.isArray(value)) return value.map(slim);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    if (v == null || DROP_KEYS.has(key) || isEmptyZero(key, v)) continue;
    out[key] = slim(v);
  }
  return out;
};
