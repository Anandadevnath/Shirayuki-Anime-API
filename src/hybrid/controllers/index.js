import { createApi, parseAnimeId, parseEpisodeQuery, parseServer } from '../_shared.js';
import * as listings from '../scraper/listings.js';
import { getHybridSchedule } from '../scraper/schedule.js';
import { getHybridEpisodeServers, getHybridEpisodeSources, getHybridSubtitles } from '../scraper/streams.js';
import { badRequest, toPage } from '../../utils/anime-shape.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('hybrid');

const requireQuery = (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) throw badRequest('q query parameter is required');
  return q;
};

// `app` holds the routes of the other providers.
export const createHybridControllers = (app) => {
  const apiOf = (c) => createApi(app, getRequestOrigin(c), () => c.set('provisional', true));

  // `read(c)` gives the parameters, which are also the cache key.
  const controller = (name, load, read = () => ({})) =>
    wrapController({
      cacheKey: (c) => `${name}:${JSON.stringify(read(c))}`,
      handler: (c) => load(apiOf(c), read(c)),
    });

  const animeController = (name, load) =>
    controller(name, load, (c) => ({
      anime: parseAnimeId(c.req.param('animeId')),
      limit: c.req.query('limit'),
      charLimit: c.req.query('charLimit'),
    }));

  const uncached = (load) => async (c) => {
    try {
      const startTime = Date.now();
      const data = await load(c);
      return c.json({ success: true, data, extractionTimeSec: Number(((Date.now() - startTime) / 1000).toFixed(3)) });
    } catch (error) {
      return c.json({ success: false, error: error.message }, error.status || 500);
    }
  };

  return {
    home: controller('home', listings.getHybridHome),
    schedule: controller('schedule', getHybridSchedule),
    browse: controller('browse', listings.getHybridBrowse, (c) => ({
      category: c.req.param('category'),
      page: toPage(c.req.query('page')),
    })),
    genre: controller('genre', listings.getHybridGenre, (c) => ({
      genre: c.req.param('genre'),
      page: toPage(c.req.query('page')),
    })),
    search: controller('search', listings.getHybridSearch, (c) => ({ q: requireQuery(c), page: toPage(c.req.query('page')) })),
    suggestion: controller('suggestion', listings.getHybridSearchSuggestion, (c) => ({ q: requireQuery(c) })),
    anime: animeController('anime', listings.getHybridDetails),
    episodes: animeController('episodes', listings.getHybridEpisodes),
    seasons: animeController('seasons', listings.getHybridSeasons),
    characters: animeController('characters', listings.getHybridCharacters),
    art: animeController('art', listings.getHybridArt),
    ids: animeController('ids', listings.getHybridIds),
    recommendations: animeController('recommendations', listings.getHybridRecommendations),

    servers: uncached((c) => {
      const { anime, ep } = parseEpisodeQuery(c.req.query());
      return getHybridEpisodeServers(apiOf(c), { anime, ep });
    }),
    sources: uncached((c) =>
      getHybridEpisodeSources(apiOf(c), {
        ...parseEpisodeQuery(c.req.query()),
        category: /^dub$/i.test(c.req.query('category') || '') ? 'dub' : 'sub',
        server: parseServer(c.req.query('server')),
      }),
    ),
    subtitles: async (c) => {
      try {
        const vtt = await getHybridSubtitles(apiOf(c), c.req.query());
        return c.body(vtt, 200, { 'Content-Type': 'text/vtt; charset=utf-8' });
      } catch (error) {
        return c.json({ success: false, error: error.message }, error.status || 500);
      }
    },
  };
};
