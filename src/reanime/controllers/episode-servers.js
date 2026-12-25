import { getReanimeEpisodeServers } from '../scraper/episode-servers.js';
import { STREAM_TTL_MS, createCache } from '../../utils/controller.js';

// Server lists rotate per episode — short cache only.
const cache = createCache(STREAM_TTL_MS);

export const reanimeEpisodeServersController = async (c) => {
  try {
    const startTime = Date.now();
    const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
    const ep = c.req.query('ep');

    if (!animeId) {
      return c.json(
        { success: false, error: 'animeId query parameter is required (e.g. naruto-bjfend)' },
        400,
      );
    }

    const cacheKey = ['reanime', 'episode-servers', animeId, ep || ''].join(':');
    const cached = cache.get(cacheKey);
    if (cached) {
      return c.json({ success: true, data: cached, extractionTimeSec: 0 });
    }

    const data = await getReanimeEpisodeServers({ animeId, ep });
    cache.set(cacheKey, data);

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data, extractionTimeSec });
  } catch (error) {
    const status = error.status || (error.response ? 502 : 500);
    return c.json({ success: false, error: error.message }, status);
  }
};
