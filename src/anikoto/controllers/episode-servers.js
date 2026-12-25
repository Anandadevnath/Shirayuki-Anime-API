import { slim } from '../../utils/slim.js';
import { getAnikotoEpisodeServers } from '../scraper/episode-servers.js';

// link-ids expire quickly — short cache only.
const cache = new Map();
const CACHE_TTL_MS = 60 * 1000;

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

// hianime /episode/servers shape; linkId/cmid stay internal to the sources resolver.
const toHianimeServers = ({ source, episodeId, episode, servers }) => {
  const pick = (category) =>
    (servers[category] || []).map(({ name, serverId }) => ({ name, serverId }));
  return { source, episodeId, episode, servers: { sub: pick('sub'), dub: pick('dub') } };
};

export const anikotoEpisodeServersController = async (c) => {
  try {
    const startTime = Date.now();
    // `animeEpisodeId` is hianime's name for the same param.
    const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
    const episodeId = c.req.query('episodeId');
    const ep = c.req.query('ep');

    if (!animeId) {
      return c.json(
        { success: false, error: 'animeId query parameter is required (e.g. naruto-eybxz)' },
        400,
      );
    }

    const cacheKey = ['anikoto', 'episode-servers', animeId, episodeId || '', ep || ''].join(':');
    const cached = getCached(cacheKey);
    if (cached) {
      return c.json({ success: true, data: slim(cached), extractionTimeSec: 0 });
    }

    const data = toHianimeServers(await getAnikotoEpisodeServers({ animeId, episodeId, ep }));
    setCached(cacheKey, data);

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data: slim(data), extractionTimeSec });
  } catch (error) {
    const status = error.status || 500;
    return c.json({ success: false, error: error.message }, status);
  }
};