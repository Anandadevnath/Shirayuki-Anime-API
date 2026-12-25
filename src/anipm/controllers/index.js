import { wrapController } from './_cache.js';
import {
  getAnipmArt,
  getAnipmCharacters,
  getAnipmDetails,
  getAnipmEpisodes,
  getAnipmIds,
  getAnipmSeasons,
} from '../scraper/anime.js';
import { getAnipmHome, getAnipmSchedule } from '../scraper/home.js';
import {
  getAnipmBrowse,
  getAnipmGenre,
  getAnipmSearch,
  getAnipmSearchSuggestion,
} from '../scraper/search.js';
import { getAnipmEpisodeServers, getAnipmEpisodeSources } from '../scraper/episode-sources.js';
import { getRequestOrigin } from '../../utils/request-origin.js';

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const anipmHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnipmHome() });

export const anipmScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getAnipmSchedule() });

export const anipmBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getAnipmBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const anipmGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getAnipmGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const anipmSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnipmSearch({ q, page: pageParam(c) }),
  })(c);
};

export const anipmSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnipmSearchSuggestion({ q }),
  })(c);
};

const animeController = (name, read) =>
  wrapController({
    cacheKey: (c) => `${name}:${c.req.param('animeId')}:${c.req.query('limit') || ''}:${c.req.query('charLimit') || ''}`,
    handler: (c) =>
      read({
        animeId: c.req.param('animeId'),
        limit: c.req.query('limit'),
        charactersLimit: c.req.query('charLimit'),
      }),
  });

export const anipmAnimeController = animeController('anime', getAnipmDetails);
export const anipmEpisodesController = animeController('episodes', getAnipmEpisodes);
export const anipmSeasonsController = animeController('seasons', getAnipmSeasons);
export const anipmCharactersController = animeController('characters', getAnipmCharacters);
export const anipmArtController = animeController('art', getAnipmArt);
export const anipmIdsController = animeController('ids', getAnipmIds);

const episodeController = (name, read) => async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  const category = c.req.query('category') === 'dub' ? 'dub' : 'sub';
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  const origin = getRequestOrigin(c);
  return wrapController({
    // The sources carry a /play url of this origin.
    cacheKey: () => `${name}:${origin}:${animeId}:${ep}:${category}`,
    handler: () => read({ animeId, ep, category, origin }),
  })(c);
};

export const anipmEpisodeServersController = episodeController('servers', getAnipmEpisodeServers);
// Player links last for hours, so the usual cache time is safe.
export const anipmEpisodeSourcesController = episodeController('sources', getAnipmEpisodeSources);
