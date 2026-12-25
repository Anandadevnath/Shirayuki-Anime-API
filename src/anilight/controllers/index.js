import { wrapController } from './_cache.js';
import {
  getAnilightArt,
  getAnilightCharacters,
  getAnilightDetails,
  getAnilightEpisodes,
  getAnilightIds,
  getAnilightRecommendations,
  getAnilightSeasons,
} from '../scraper/anime.js';
import { getAnilightHome, getAnilightSchedule } from '../scraper/home.js';
import {
  getAnilightBrowse,
  getAnilightGenre,
  getAnilightSearch,
  getAnilightSearchSuggestion,
} from '../scraper/search.js';
import { getAnilightEpisodeSources, getAnilightEpisodeServers } from '../scraper/episode-sources.js';
import { proxyStream } from '../../hianime/scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';

const API_BASE = '/api/v2/anilight';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;
const SOURCES_CACHE_TTL_MS = 60 * 1000; // stream tokens are short-lived

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const anilightHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnilightHome() });

export const anilightScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getAnilightSchedule() });

export const anilightBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getAnilightBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const anilightGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getAnilightGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const anilightSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnilightSearch({ q, page: pageParam(c) }),
  })(c);
};

export const anilightSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnilightSearchSuggestion({ q }),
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

export const anilightAnimeController = animeController('anime', getAnilightDetails);
export const anilightEpisodesController = animeController('episodes', getAnilightEpisodes);
export const anilightSeasonsController = animeController('seasons', getAnilightSeasons);
export const anilightCharactersController = animeController('characters', getAnilightCharacters);
export const anilightArtController = animeController('art', getAnilightArt);
export const anilightIdsController = animeController('ids', getAnilightIds);
export const anilightRecommendationsController = animeController('recommendations', getAnilightRecommendations);

export const anilightEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getAnilightEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const sourcesCache = new Map();

const EMBED_REFERER = 'https://megaplay.buzz/';

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  const proxied = (url, name) =>
    `${origin}${PROXY_BASE_PATH}/${name}?url=${encodeURIComponent(url)}&ref=${encodeURIComponent(EMBED_REFERER)}`;
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...data,
    // The subtitle host answers 403 without the referer.
    tracks: data.tracks.map((track) => ({ ...track, file: proxied(track.file, 'subtitles.vtt') })),
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8: `${origin}${API_BASE}/play?${play.toString()}`,
        embeddedUrl: proxied(data.link, 'stream.m3u8'),
      },
    ],
  };
};

export const anilightEpisodeSourcesController = async (c) => {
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
      data = await getAnilightEpisodeSources({ animeId, ep, category, server });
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

export const anilightProxyController = async (c) => {
  try {
    const url = c.req.query('url');
    if (!url) return c.json({ success: false, error: 'url query parameter is required' }, 400);
    const result = await proxyStream({ url, referer: c.req.query('ref'), basePath: PROXY_BASE_PATH });
    c.header('Content-Type', result.contentType);
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Cache-Control', 'no-store');
    return c.body(result.body);
  } catch (error) {
    return c.json({ success: false, error: error.message }, error.status || 500);
  }
};
