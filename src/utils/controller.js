import { slim } from './slim.js';

// The controller parts that every provider shares. Each call makes its own cache.

const METADATA_TTL_MS = 5 * 60 * 1000;
export const STREAM_TTL_MS = 60 * 1000; // stream tokens and link ids are short-lived

export const createCache = (ttlMs) => {
  const items = new Map();
  return {
    get: (key) => {
      const item = items.get(key);
      return item && Date.now() <= item.expiresAt ? item.value : null;
    },
    // Expired entries are dropped on every write, so keys that are never read again do not pile up.
    set: (key, value) => {
      for (const [k, item] of items) if (Date.now() > item.expiresAt) items.delete(k);
      items.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  };
};

const secondsSince = (startTime) => Number(((Date.now() - startTime) / 1000).toFixed(3));

// Gives a provider its `wrapController`, which adds the 5-min cache and the response envelope to a scraper.
// `cacheKey(c)` builds a unique key; `handler(c)` returns data.
export const createWrapController = (provider) => {
  const cache = createCache(METADATA_TTL_MS);
  return ({ cacheKey, handler }) => async (c) => {
    try {
      const startTime = Date.now();
      const key = `${provider}:${cacheKey(c)}`;
      let data = cache.get(key);
      if (!data) {
        data = slim(await handler(c));
        // The hybrid sets this when a better provider was only slow: the next request finds its answer cached.
        if (!c.get('provisional')) cache.set(key, data);
      }
      return c.json({ success: true, data, extractionTimeSec: secondsSince(startTime) });
    } catch (error) {
      const status = error.status || (error.response ? 502 : 500);
      const message = error instanceof Error ? error.message : String(error);
      return c.json({ success: false, error: message }, status);
    }
  };
};

// /episode/sources. `load` resolves the stream, and `present(c, data, { animeId, ep })` adds the urls of this server.
export const createSourcesController = (load, present) => {
  const cache = createCache(STREAM_TTL_MS);
  return async (c) => {
    try {
      const startTime = Date.now();
      const { ep, server } = c.req.query();
      const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
      const category = c.req.query('category') === 'dub' ? 'dub' : 'sub';
      if (!animeId || !ep) {
        return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
      }

      const key = [animeId, ep, category, server || ''].join(':');
      let data = cache.get(key);
      if (!data) {
        data = await load({ animeId, ep, category, server });
        if (data.streamResolved) cache.set(key, data);
      }
      return c.json({ success: true, data: present(c, data, { animeId, ep }), extractionTimeSec: secondsSince(startTime) });
    } catch (error) {
      return c.json({ success: false, error: error.message }, error.status || 500);
    }
  };
};

// /proxy. `load(url, c)` returns { body, contentType }.
export const createProxyController = (load, missingUrl = 'url query parameter is required') => async (c) => {
  try {
    const url = c.req.query('url');
    if (!url) return c.json({ success: false, error: missingUrl }, 400);
    const result = await load(url, c);
    c.header('Content-Type', result.contentType);
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Cache-Control', 'no-store');
    return c.body(result.body);
  } catch (error) {
    return c.json({ success: false, error: error.message }, error.status || 500);
  }
};
