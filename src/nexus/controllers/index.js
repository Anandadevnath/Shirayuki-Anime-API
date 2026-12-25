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
import { getNexusEpisodeServers, getNexusEpisodeSources } from '../scraper/episode-sources.js';
import { getRequestOrigin } from '../../utils/request-origin.js';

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

export const nexusEpisodeServersController = episodeController('servers', getNexusEpisodeServers);
export const nexusEpisodeSourcesController = episodeController('sources', getNexusEpisodeSources);
