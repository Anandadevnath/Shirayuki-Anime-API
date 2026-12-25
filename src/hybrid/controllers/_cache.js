import { slim } from '../../utils/slim.js';

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

const getCached = (key) => {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    cache.delete(key);
    return null;
  }
  return item.value;
};

// Expired entries are dropped on every write, so keys that are never read again do not pile up.
const setCached = (key, value) => {
  for (const [k, item] of cache) if (Date.now() > item.expiresAt) cache.delete(k);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

// Wrap a scraper handler with the shared 5-min cache + response envelope used
// across the repo. `cacheKey(c)` builds a unique key; `handler(c)` returns data.
export const wrapController = ({ cacheKey, handler }) => async (c) => {
  try {
    const startTime = Date.now();
    const key = `hybrid:${cacheKey(c)}`;

    const cached = getCached(key);
    if (cached) {
      const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
      return c.json({ success: true, data: cached, extractionTimeSec });
    }

    const data = slim(await handler(c));
    // Not kept when a better provider was only slow: the next request finds its answer cached.
    if (!c.get('provisional')) setCached(key, data);

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data, extractionTimeSec });
  } catch (error) {
    const status = error.status || (error.response ? 502 : 500);
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ success: false, error: message }, status);
  }
};
