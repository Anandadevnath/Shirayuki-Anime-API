import { wrapController } from './_cache.js';
import { getAnimexBrowse, getAnimexGenre, getAnimexHomePage } from '../scraper/home.js';
import { getAnimexSearch, getAnimexSearchSuggestion } from '../scraper/search.js';
import { getAnimexSchedule } from '../scraper/schedule.js';
import {
  getAnimexAnimeDetails,
  getAnimexArt,
  getAnimexArtists,
  getAnimexCharacters,
  getAnimexEpisodes,
  getAnimexSeasons,
  getAnimexIds,
  getAnimexRecommendations,
} from '../scraper/anime.js';

export const animexHomeController = wrapController({
  cacheKey: () => 'home',
  handler: () => getAnimexHomePage(),
});

export const animexSearchController = wrapController({
  cacheKey: (c) => `search:${c.req.query('q') || ''}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnimexSearch({ q: c.req.query('q'), page: c.req.query('page') }),
});

export const animexSearchSuggestionController = wrapController({
  cacheKey: (c) => `search-suggestion:${c.req.query('q') || ''}`,
  handler: (c) => getAnimexSearchSuggestion({ q: c.req.query('q') }),
});

export const animexAnimeController = wrapController({
  cacheKey: (c) => `anime:${c.req.param('animeId')}`,
  handler: (c) => getAnimexAnimeDetails({ animeId: c.req.param('animeId') }),
});

export const animexEpisodesController = wrapController({
  cacheKey: (c) => `episodes:${c.req.param('animeId')}`,
  handler: (c) => getAnimexEpisodes({ animeId: c.req.param('animeId') }),
});

export const animexScheduleController = wrapController({
  cacheKey: () => 'schedule',
  handler: () => getAnimexSchedule(),
});

export const animexBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnimexBrowse({ category: c.req.param('category'), page: c.req.query('page') }),
});

export const animexGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnimexGenre({ genre: c.req.param('genre'), page: c.req.query('page') }),
});

export const animexSeasonsController = wrapController({
  cacheKey: (c) => `seasons:${c.req.param('animeId')}`,
  handler: (c) => getAnimexSeasons({ animeId: c.req.param('animeId') }),
});

export const animexCharactersController = wrapController({
  cacheKey: (c) => `characters:${c.req.param('animeId')}:${c.req.query('limit') || ''}`,
  handler: (c) => getAnimexCharacters({ animeId: c.req.param('animeId'), limit: c.req.query('limit') }),
});

export const animexArtistsController = wrapController({
  cacheKey: (c) => `artists:${c.req.param('animeId')}`,
  handler: (c) => getAnimexArtists({ animeId: c.req.param('animeId') }),
});

export const animexArtController = wrapController({
  cacheKey: (c) => `art:${c.req.param('animeId')}:${c.req.query('charLimit') || ''}`,
  handler: (c) => getAnimexArt({ animeId: c.req.param('animeId'), charactersLimit: c.req.query('charLimit') }),
});

export const animexIdsController = wrapController({
  cacheKey: (c) => `ids:${c.req.param('animeId')}`,
  handler: (c) => getAnimexIds({ animeId: c.req.param('animeId') }),
});

export const animexRecommendationsController = wrapController({
  cacheKey: (c) => `recommendations:${c.req.param('animeId')}`,
  handler: (c) => getAnimexRecommendations({ animeId: c.req.param('animeId') }),
});
