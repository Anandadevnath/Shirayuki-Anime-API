import { wrapController } from './_cache.js';
import { getAnikotoHomePage } from '../scraper/home.js';
import { getAnikotoBrowse, getAnikotoGenre, getAnikotoSearch, getAnikotoSearchSuggestion } from '../scraper/search.js';
import { getAnikotoAnimeDetails, getAnikotoArtists, getAnikotoEpisodes, getAnikotoRecommendations } from '../scraper/anime.js';
import { getAnikotoSchedule } from '../scraper/schedule.js';
import { getAnikotoSeasons } from '../scraper/seasons.js';
import { getAnikotoArt, getAnikotoCharacters, getAnikotoIds } from '../scraper/characters.js';

export const anikotoHomeController = wrapController({
  cacheKey: () => 'home',
  handler: () => getAnikotoHomePage(),
});

export const anikotoBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnikotoBrowse({ category: c.req.param('category'), page: c.req.query('page') }),
});

export const anikotoSearchController = wrapController({
  cacheKey: (c) => `search:${c.req.query('q') || ''}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnikotoSearch({ q: c.req.query('q'), page: c.req.query('page') }),
});

export const anikotoSearchSuggestionController = wrapController({
  cacheKey: (c) => `search-suggestion:${c.req.query('q') || ''}`,
  handler: (c) => getAnikotoSearchSuggestion({ q: c.req.query('q') }),
});

export const anikotoAnimeController = wrapController({
  cacheKey: (c) => `anime:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoAnimeDetails({ animeId: c.req.param('animeId') }),
});

export const anikotoEpisodesController = wrapController({
  cacheKey: (c) => `episodes:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoEpisodes({ animeId: c.req.param('animeId') }),
});

export const anikotoScheduleController = wrapController({
  cacheKey: () => 'schedule',
  handler: () => getAnikotoSchedule(),
});

export const anikotoGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${c.req.query('page') || '1'}`,
  handler: (c) => getAnikotoGenre({ genre: c.req.param('genre'), page: c.req.query('page') }),
});

export const anikotoSeasonsController = wrapController({
  cacheKey: (c) => `seasons:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoSeasons({ animeId: c.req.param('animeId') }),
});

export const anikotoCharactersController = wrapController({
  cacheKey: (c) => `characters:${c.req.param('animeId')}:${c.req.query('limit') || ''}`,
  handler: (c) => getAnikotoCharacters({ animeId: c.req.param('animeId'), limit: c.req.query('limit') }),
});

export const anikotoArtistsController = wrapController({
  cacheKey: (c) => `artists:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoArtists({ animeId: c.req.param('animeId') }),
});

export const anikotoArtController = wrapController({
  cacheKey: (c) => `art:${c.req.param('animeId')}:${c.req.query('charLimit') || ''}`,
  handler: (c) => getAnikotoArt({ animeId: c.req.param('animeId'), charactersLimit: c.req.query('charLimit') }),
});

export const anikotoIdsController = wrapController({
  cacheKey: (c) => `ids:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoIds({ animeId: c.req.param('animeId') }),
});

export const anikotoRecommendationsController = wrapController({
  cacheKey: (c) => `recommendations:${c.req.param('animeId')}`,
  handler: (c) => getAnikotoRecommendations({ animeId: c.req.param('animeId') }),
});
