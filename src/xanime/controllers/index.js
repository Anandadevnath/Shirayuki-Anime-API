import { wrapController } from './_cache.js';
import {
  getXanimeArt,
  getXanimeCharacters,
  getXanimeDetails,
  getXanimeEpisodes,
  getXanimeIds,
} from '../scraper/anime.js';
import { getXanimeHome, getXanimeSchedule } from '../scraper/home.js';
import {
  getXanimeBrowse,
  getXanimeGenre,
  getXanimeSearch,
  getXanimeSearchSuggestion,
} from '../scraper/search.js';

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const xanimeHomeController = wrapController({ cacheKey: () => 'home', handler: () => getXanimeHome() });

export const xanimeScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getXanimeSchedule() });

export const xanimeBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getXanimeBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const xanimeGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getXanimeGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const xanimeSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getXanimeSearch({ q, page: pageParam(c) }),
  })(c);
};

export const xanimeSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getXanimeSearchSuggestion({ q }),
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

export const xanimeAnimeController = animeController('anime', getXanimeDetails);
export const xanimeEpisodesController = animeController('episodes', getXanimeEpisodes);
export const xanimeCharactersController = animeController('characters', getXanimeCharacters);
export const xanimeArtController = animeController('art', getXanimeArt);
export const xanimeIdsController = animeController('ids', getXanimeIds);
