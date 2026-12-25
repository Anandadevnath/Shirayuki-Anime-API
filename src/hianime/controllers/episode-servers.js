import { slim } from '../../utils/slim.js';
import { getHianimeEpisodeServers } from '../scraper/episode-servers.js';

// link-ids expire quickly — short cache only.
const episodeServersCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

const getCached = (key) => {
  const item = episodeServersCache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    episodeServersCache.delete(key);
    return null;
  }
  return item.value;
};
// Expired entries are dropped on every write, so keys that are never read again do not pile up.
const setCached = (key, value) => {
  for (const [k, item] of episodeServersCache) if (Date.now() > item.expiresAt) episodeServersCache.delete(k);
  episodeServersCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

// Clients pick a server by name or id; embed/hash are only for the sources scraper.
const toPublic = (list) => list.map(({ name, serverId }) => ({ name, serverId }));

export const hianimeEpisodeServersController = async (c) => {
  try {
    const startTime = Date.now();
    const episodeId = c.req.query('episodeId');
    const animeEpisodeId = c.req.query('animeEpisodeId');
    const ep = c.req.query('ep');

    if (!episodeId && !animeEpisodeId) {
      return c.json(
        { success: false, error: 'episodeId (or animeEpisodeId + ep) query parameter is required' },
        400,
      );
    }

    const cacheKey = ['hianime', 'episode-servers', episodeId || '', animeEpisodeId || '', ep || ''].join(':');
    const cachedData = getCached(cacheKey);
    if (cachedData) {
      return c.json({ success: true, data: slim(cachedData), extractionTimeSec: 0 });
    }

    const { servers, ...rest } = await getHianimeEpisodeServers({ episodeId, animeEpisodeId, ep });
    const data = { ...rest, servers: { sub: toPublic(servers.sub), dub: toPublic(servers.dub) } };
    setCached(cacheKey, data);

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data: slim(data), extractionTimeSec });
  } catch (error) {
    const status = error.status || 500;
    return c.json({ success: false, error: error.message }, status);
  }
};
