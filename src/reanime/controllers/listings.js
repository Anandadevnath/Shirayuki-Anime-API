import { wrapController } from './_cache.js';
import { getReanimeHomePage } from '../scraper/home.js';
import {
  getReanimeSearch,
  getReanimeSearchSuggestion,
  getReanimeBrowse,
  getReanimeGenre,
} from '../scraper/search.js';
import { getReanimeSchedule } from '../scraper/schedule.js';
import {
  getReanimeAnimeDetails,
  getReanimeEpisodes,
  getReanimeCharacters,
  getReanimeArtists,
  getReanimeArt,
  getReanimeSeasons,
  getReanimeIds,
  getReanimeRecommendations,
} from '../scraper/anime.js';

export const reanimeHomeController = wrapController({
  cacheKey: () => 'home',
  handler: () => getReanimeHomePage(),
});

export const reanimeScheduleController = wrapController({
  cacheKey: () => 'schedule',
  handler: () => getReanimeSchedule(),
});

export const reanimeBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${c.req.query('page') || '1'}`,
  handler: (c) => getReanimeBrowse({ category: c.req.param('category'), page: c.req.query('page') }),
});

export const reanimeGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${c.req.query('page') || '1'}`,
  handler: (c) =>
    getReanimeGenre({ genre: c.req.param('genre'), page: c.req.query('page') }),
});

export const reanimeSearchController = wrapController({
  cacheKey: (c) =>
    `search:${c.req.query('q') || ''}:${c.req.query('page') || '1'}:${
      c.req.query('format') || ''
    }:${c.req.query('status') || ''}:${c.req.query('season') || ''}:${
      c.req.query('year') || ''
    }:${c.req.query('genre') || ''}`,
  handler: (c) =>
    getReanimeSearch({
      q: c.req.query('q'),
      page: c.req.query('page'),
      filters: {
        format: c.req.query('format'),
        status: c.req.query('status'),
        season: c.req.query('season'),
        year: c.req.query('year'),
        genre: c.req.query('genre'),
      },
    }),
});

export const reanimeSearchSuggestionController = wrapController({
  cacheKey: (c) => `search-suggestion:${c.req.query('q') || ''}`,
  handler: (c) => getReanimeSearchSuggestion({ q: c.req.query('q') }),
});

export const reanimeAnimeController = wrapController({
  cacheKey: (c) => `anime:${c.req.param('animeId')}`,
  handler: (c) => getReanimeAnimeDetails({ animeId: c.req.param('animeId') }),
});

export const reanimeEpisodesController = wrapController({
  cacheKey: (c) => `episodes:${c.req.param('animeId')}`,
  handler: (c) => getReanimeEpisodes({ animeId: c.req.param('animeId') }),
});

export const reanimeCharactersController = wrapController({
  cacheKey: (c) => `characters:${c.req.param('animeId')}:${c.req.query('limit') || ''}`,
  handler: (c) => getReanimeCharacters({ animeId: c.req.param('animeId'), limit: c.req.query('limit') }),
});

export const reanimeArtistsController = wrapController({
  cacheKey: (c) => `artists:${c.req.param('animeId')}`,
  handler: (c) => getReanimeArtists({ animeId: c.req.param('animeId') }),
});

export const reanimeArtController = wrapController({
  cacheKey: (c) => `art:${c.req.param('animeId')}:${c.req.query('charLimit') || ''}`,
  handler: (c) => getReanimeArt({ animeId: c.req.param('animeId'), charactersLimit: c.req.query('charLimit') }),
});

export const reanimeSeasonsController = wrapController({
  cacheKey: (c) => `seasons:${c.req.param('animeId')}`,
  handler: (c) => getReanimeSeasons({ animeId: c.req.param('animeId') }),
});

export const reanimeIdsController = wrapController({
  cacheKey: (c) => `ids:${c.req.param('animeId')}`,
  handler: (c) => getReanimeIds({ animeId: c.req.param('animeId') }),
});

export const reanimeRecommendationsController = wrapController({
  cacheKey: (c) => `recommendations:${c.req.param('animeId')}`,
  handler: (c) => getReanimeRecommendations({ animeId: c.req.param('animeId') }),
});
