import { wrapController } from './_cache.js';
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

const API_BASE = '/api/v2/miruro';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;
const SOURCES_CACHE_TTL_MS = 60 * 1000; // stream tokens are short-lived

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

const sourcesCache = new Map();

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

export const miruroEpisodeSourcesController = async (c) => {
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
      data = await getMiruroEpisodeSources({ animeId, ep, category, server });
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

export const miruroProxyController = async (c) => {
  try {
    const url = c.req.query('url');
    if (!url) return c.json({ success: false, error: 'url query parameter is required' }, 400);
    const result = await proxyMiruroStream({
      url,
      referer: c.req.query('ref'),
      audio: c.req.query('audio'),
      basePath: PROXY_BASE_PATH,
    });
    c.header('Content-Type', result.contentType);
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Cache-Control', 'no-store');
    return c.body(result.body);
  } catch (error) {
    return c.json({ success: false, error: error.message }, error.status || 500);
  }
};
