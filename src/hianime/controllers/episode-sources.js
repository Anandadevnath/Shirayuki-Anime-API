import { slim } from '../../utils/slim.js';
import { getHianimeEpisodeSources } from '../scraper/episode-sources.js';
import { getRequestOrigin } from '../../utils/request-origin.js';

// megaplay tokens expire — short cache only.
const sourcesCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

const getCached = (key) => {
  const item = sourcesCache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    sourcesCache.delete(key);
    return null;
  }
  return item.value;
};
// Expired entries are dropped on every write, so keys that are never read again do not pile up.
const setCached = (key, value) => {
  for (const [k, item] of sourcesCache) if (Date.now() > item.expiresAt) sourcesCache.delete(k);
  sourcesCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

// Build a dynamic source URL to the built-in player page (/play) for this episode.
const buildPlayUrl = (c, params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) q.set(k, v);
  });
  return `${getRequestOrigin(c)}/api/v2/hianime/play?${q.toString()}`;
};

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  // Per-host referer from the resolver (e.g. https://zokoanime.video/); keep the
  // megaplay origin as the fallback so existing megaplay/vidplay flows are unchanged.
  const srcReferer = data.referer || 'https://megaplay.buzz/';
  const sources = (data.link
    ? [
        {
          url: data.link,
          type: /\.m3u8(\?|$)/i.test(data.link) ? 'm3u8' : 'mp4',
          quality: 'auto',
          proxyM3u8: buildPlayUrl(c, params),
          embeddedUrl: data.link
            ? `${origin}/api/v2/hianime/proxy?url=${encodeURIComponent(data.link)}&ref=${encodeURIComponent(srcReferer)}`
            : null,
        },
      ]
    : []);

  return {
    ...data,
    sources,
  };
};

export const hianimeEpisodeSourcesController = async (c) => {
  try {
    const startTime = Date.now();
    const { episodeId, animeEpisodeId, ep, server, category } = c.req.query();

    if (!episodeId && !animeEpisodeId) {
      return c.json(
        { success: false, error: 'episodeId (or animeEpisodeId + ep) query parameter is required' },
        400,
      );
    }

    const params = { episodeId, animeEpisodeId, ep, server, category };
    const cacheKey = [
      'hianime',
      'episode-sources',
      episodeId || '',
      animeEpisodeId || '',
      ep || '',
      server || '',
      category || '',
    ].join(':');

    const cachedData = getCached(cacheKey);
    if (cachedData) {
      return c.json({ success: true, data: slim(withProxiedSources(c, cachedData, params)), extractionTimeSec: 0 });
    }

    const data = await getHianimeEpisodeSources({
      episodeId,
      animeEpisodeId,
      ep,
      server,
      category,
    });
    setCached(cacheKey, data);

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data: slim(withProxiedSources(c, data, params)), extractionTimeSec });
  } catch (error) {
    const status = error.status || 500;
    return c.json({ success: false, error: error.message }, status);
  }
};
