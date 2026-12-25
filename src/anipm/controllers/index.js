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
