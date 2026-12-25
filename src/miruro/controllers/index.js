import {
  getMiruroArt,
  getMiruroCharacters,
  getMiruroDetails,
  getMiruroEpisodes,
  getMiruroIds,
  getMiruroRecommendations,
  getMiruroSeasons,
} from '../scraper/anime.js';
import { getMiruroHome, getMiruroSchedule } from '../scraper/home.js';
import {
  getMiruroBrowse,
  getMiruroGenre,
  getMiruroSearch,
  getMiruroSearchSuggestion,
} from '../scraper/search.js';
import { getMiruroEpisodeSources, getMiruroEpisodeServers } from '../scraper/episode-sources.js';
import { proxyMiruroStream } from '../scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { createProxyController, createSourcesController, createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('miruro');

const API_BASE = '/api/v2/miruro';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const miruroHomeController = wrapController({ cacheKey: () => 'home', handler: () => getMiruroHome() });

export const miruroScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getMiruroSchedule() });

export const miruroBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getMiruroBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const miruroGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getMiruroGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const miruroSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getMiruroSearch({ q, page: pageParam(c) }),
  })(c);
};

export const miruroSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getMiruroSearchSuggestion({ q }),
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

export const miruroAnimeController = animeController('anime', getMiruroDetails);
export const miruroEpisodesController = animeController('episodes', getMiruroEpisodes);
export const miruroSeasonsController = animeController('seasons', getMiruroSeasons);
export const miruroCharactersController = animeController('characters', getMiruroCharacters);
export const miruroArtController = animeController('art', getMiruroArt);
export const miruroIdsController = animeController('ids', getMiruroIds);
export const miruroRecommendationsController = animeController('recommendations', getMiruroRecommendations);

export const miruroEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getMiruroEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const proxied = (origin, url, referer, ext) =>
  `${origin}${PROXY_BASE_PATH}/stream${ext}?url=${encodeURIComponent(url)}&ref=${encodeURIComponent(referer)}`;

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...data,
    // The proxy also turns SRT and ASS subtitles into WebVTT.
    tracks: data.tracks.map(({ referer, ...t }) => ({ ...t, file: proxied(origin, t.file, referer, '.vtt') })),
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8: `${origin}${API_BASE}/play?${play.toString()}`,
        embeddedUrl: `${proxied(origin, data.link, data.referer, '.m3u8')}${data.category === 'dub' ? '&audio=en' : ''}`,
      },
    ],
  };
};

export const miruroEpisodeSourcesController = createSourcesController(getMiruroEpisodeSources, withProxiedSources);

export const miruroProxyController = createProxyController((url, c) =>
  proxyMiruroStream({
    url,
    referer: c.req.query('ref'),
    audio: c.req.query('audio'),
    basePath: PROXY_BASE_PATH,
  }),
);
