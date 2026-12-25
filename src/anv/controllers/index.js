import {
  getAnvArt,
  getAnvBrowse,
  getAnvCharacters,
  getAnvDetails,
  getAnvEpisodes,
  getAnvGenre,
  getAnvHome,
  getAnvIds,
  getAnvRecommendations,
  getAnvSchedule,
  getAnvSearch,
  getAnvSearchSuggestion,
  getAnvSeasons,
} from '../scraper/catalog.js';
import { getAnvEpisodeSources, getAnvEpisodeServers } from '../scraper/episode-sources.js';
import { proxyAnvStream } from '../scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { createProxyController, createSourcesController, createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('anv');

const API_BASE = '/api/v2/anv';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const anvHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnvHome() });

export const anvScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getAnvSchedule() });

export const anvBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getAnvBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const anvGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getAnvGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const anvSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnvSearch({ q, page: pageParam(c) }),
  })(c);
};

export const anvSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnvSearchSuggestion({ q }),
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

export const anvAnimeController = animeController('anime', getAnvDetails);
export const anvEpisodesController = animeController('episodes', getAnvEpisodes);
export const anvSeasonsController = animeController('seasons', getAnvSeasons);
export const anvCharactersController = animeController('characters', getAnvCharacters);
export const anvArtController = animeController('art', getAnvArt);
export const anvIdsController = animeController('ids', getAnvIds);
export const anvRecommendationsController = animeController('recommendations', getAnvRecommendations);

export const anvEpisodeServersController = wrapController({
  cacheKey: (c) => `servers:${c.req.query('animeId') || c.req.query('animeEpisodeId')}:${c.req.query('ep')}`,
  handler: (c) =>
    getAnvEpisodeServers({ animeId: c.req.query('animeId') || c.req.query('animeEpisodeId'), ep: c.req.query('ep') }),
});

// ---- sources (hianime-shaped) ------------------------------------------------

const proxied = (origin, url, ext = '') =>
  `${origin}${PROXY_BASE_PATH}${ext ? `/stream${ext}` : ''}?url=${encodeURIComponent(url)}`;

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...data,
    // Raw anv /stream URLs need anv's session cookie, so tracks go through our proxy too.
    tracks: data.tracks.map((t) => ({ ...t, file: proxied(origin, t.file, '.vtt') })),
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8: `${origin}${API_BASE}/play?${play.toString()}`,
        embeddedUrl: proxied(origin, data.link, '.m3u8'),
      },
    ],
  };
};

export const anvEpisodeSourcesController = createSourcesController(getAnvEpisodeSources, withProxiedSources);

export const anvProxyController = createProxyController((url) =>
  proxyAnvStream({ url, basePath: PROXY_BASE_PATH }),
);
