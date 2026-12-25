import { wrapController } from './_cache.js';
import {
  getAnipmArt,
  getAnipmCharacters,
  getAnipmDetails,
  getAnipmEpisodes,
  getAnipmIds,
  getAnipmSeasons,
} from '../scraper/anime.js';
import { getAnipmHome, getAnipmSchedule } from '../scraper/home.js';
import {
  getAnipmBrowse,
  getAnipmGenre,
  getAnipmSearch,
  getAnipmSearchSuggestion,
} from '../scraper/search.js';
import { getAnipmEpisodeServers, getAnipmEpisodeSources } from '../scraper/episode-sources.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { proxyStream } from '../../hianime/scraper/proxy.js';

const API_BASE = '/api/v2/anipm';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;
const SOURCES_CACHE_TTL_MS = 60 * 1000; // stream tokens are short-lived

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const anipmHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnipmHome() });

export const anipmScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getAnipmSchedule() });

export const anipmBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getAnipmBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const anipmGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getAnipmGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const anipmSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnipmSearch({ q, page: pageParam(c) }),
  })(c);
};

export const anipmSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnipmSearchSuggestion({ q }),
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

export const anipmAnimeController = animeController('anime', getAnipmDetails);
export const anipmEpisodesController = animeController('episodes', getAnipmEpisodes);
export const anipmSeasonsController = animeController('seasons', getAnipmSeasons);
export const anipmCharactersController = animeController('characters', getAnipmCharacters);
export const anipmArtController = animeController('art', getAnipmArt);
export const anipmIdsController = animeController('ids', getAnipmIds);

export const anipmEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getAnipmEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const sourcesCache = new Map();

const EMBED_REFERER = 'https://megaplay.buzz/';

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  const proxied = (url, name) =>
    `${origin}${PROXY_BASE_PATH}/${name}?url=${encodeURIComponent(url)}&ref=${encodeURIComponent(EMBED_REFERER)}`;
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  const proxyM3u8 = `${origin}${API_BASE}/play?${play.toString()}`;
  if (!data.link) {
    const { embed } = data;
    const sources = embed
      ? [{ url: embed, type: 'embed', quality: 'auto', browserOnly: true, proxyM3u8, embeddedUrl: embed }]
      : [];
    return { ...data, sources };
  }
  return {
    ...data,
    // The subtitle host answers 403 without the referer.
    tracks: data.tracks.map((track) => ({ ...track, file: proxied(track.file, 'subtitles.vtt') })),
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8,
        embeddedUrl: proxied(data.link, 'stream.m3u8'),
      },
    ],
  };
};

export const anipmEpisodeSourcesController = async (c) => {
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
      data = await getAnipmEpisodeSources({ animeId, ep, category, server });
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

export const anipmProxyController = async (c) => {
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
