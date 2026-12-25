import { wrapController } from './_cache.js';
import {
  getNexusArt,
  getNexusCharacters,
  getNexusDetails,
  getNexusEpisodes,
  getNexusIds,
  getNexusSeasons,
} from '../scraper/anime.js';
import { getNexusHome, getNexusSchedule } from '../scraper/home.js';
import {
  getNexusBrowse,
  getNexusGenre,
  getNexusSearch,
  getNexusSearchSuggestion,
} from '../scraper/search.js';

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const nexusHomeController = wrapController({ cacheKey: () => 'home', handler: () => getNexusHome() });

export const nexusScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getNexusSchedule() });

export const nexusBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getNexusBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const nexusGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getNexusGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const nexusSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getNexusSearch({ q, page: pageParam(c) }),
  })(c);
};

export const nexusSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getNexusSearchSuggestion({ q }),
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

export const nexusAnimeController = animeController('anime', getNexusDetails);
export const nexusEpisodesController = animeController('episodes', getNexusEpisodes);
export const nexusSeasonsController = animeController('seasons', getNexusSeasons);
export const nexusCharactersController = animeController('characters', getNexusCharacters);
export const nexusArtController = animeController('art', getNexusArt);
export const nexusIdsController = animeController('ids', getNexusIds);
