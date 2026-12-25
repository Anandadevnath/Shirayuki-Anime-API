import { wrapController } from './_cache.js';
import {
  getAnikageArt,
  getAnikageCharacters,
  getAnikageDetails,
  getAnikageEpisodes,
  getAnikageIds,
  getAnikageRecommendations,
  getAnikageSeasons,
} from '../scraper/anime.js';
import { getAnikageHome, getAnikageSchedule } from '../scraper/home.js';
import {
  getAnikageBrowse,
  getAnikageGenre,
  getAnikageSearch,
  getAnikageSearchSuggestion,
} from '../scraper/search.js';
import { getAnikageEpisodeSources, getAnikageEpisodeServers } from '../scraper/episode-sources.js';
import { proxyAnikageStream } from '../scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';

const API_BASE = '/api/v2/anikage';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;
const SOURCES_CACHE_TTL_MS = 60 * 1000; // stream tokens are short-lived

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const anikageHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnikageHome() });

export const anikageScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getAnikageSchedule() });

export const anikageBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getAnikageBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const anikageGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getAnikageGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const anikageSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnikageSearch({ q, page: pageParam(c) }),
  })(c);
};

export const anikageSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnikageSearchSuggestion({ q }),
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

export const anikageAnimeController = animeController('anime', getAnikageDetails);
export const anikageEpisodesController = animeController('episodes', getAnikageEpisodes);
export const anikageSeasonsController = animeController('seasons', getAnikageSeasons);
export const anikageCharactersController = animeController('characters', getAnikageCharacters);
export const anikageArtController = animeController('art', getAnikageArt);
export const anikageIdsController = animeController('ids', getAnikageIds);
export const anikageRecommendationsController = animeController('recommendations', getAnikageRecommendations);

export const anikageEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getAnikageEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const sourcesCache = new Map();

const proxied = (origin, url, ext = '') =>
  `${origin}${PROXY_BASE_PATH}${ext ? `/stream${ext}` : ''}?url=${encodeURIComponent(url)}`;

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...data,
    // The media host refuses requests from other origins, so tracks go through our proxy too.
    tracks: data.tracks.map((t) => ({ ...t, file: proxied(origin, t.file, '.vtt') })),
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8: `${origin}${API_BASE}/play?${play.toString()}`,
        embeddedUrl: `${proxied(origin, data.link, '.m3u8')}${data.category === 'dub' ? '&audio=en' : ''}`,
      },
    ],
  };
};

export const anikageEpisodeSourcesController = async (c) => {
  try {
    const startTime = Date.now();
    const { ep, server } = c.req.query();
    const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
    const category = c.req.query('category') === 'dub' ? 'dub' : 'sub';
    if (!animeId || !ep) {
      return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
    }

    const key = [animeId, ep, category, server || ''].join(':');
    const hit = sourcesCache.get(key);
    let data = hit && Date.now() < hit.expiresAt ? hit.value : null;
    if (!data) {
      data = await getAnikageEpisodeSources({ animeId, ep, category, server });
      if (data.streamResolved) {
        // Expired entries are dropped on every write, so keys that are never read again do not pile up.
        for (const [k, item] of sourcesCache) if (Date.now() > item.expiresAt) sourcesCache.delete(k);
        sourcesCache.set(key, { value: data, expiresAt: Date.now() + SOURCES_CACHE_TTL_MS });
      }
    }

    const extractionTimeSec = Number(((Date.now() - startTime) / 1000).toFixed(3));
    return c.json({ success: true, data: withProxiedSources(c, data, { animeId, ep }), extractionTimeSec });
  } catch (error) {
    return c.json({ success: false, error: error.message }, error.status || 500);
  }
};

export const anikageProxyController = async (c) => {
  try {
    const url = c.req.query('url');
    if (!url) return c.json({ success: false, error: 'url query parameter is required' }, 400);
    const result = await proxyAnikageStream({ url, audio: c.req.query('audio'), basePath: PROXY_BASE_PATH });
    c.header('Content-Type', result.contentType);
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Cache-Control', 'no-store');
    return c.body(result.body);
  } catch (error) {
    return c.json({ success: false, error: error.message }, error.status || 500);
  }
};
