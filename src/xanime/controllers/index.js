import {
  getXanimeArt,
  getXanimeCharacters,
  getXanimeDetails,
  getXanimeEpisodes,
  getXanimeIds,
} from '../scraper/anime.js';
import { getXanimeHome, getXanimeSchedule } from '../scraper/home.js';
import {
  getXanimeBrowse,
  getXanimeGenre,
  getXanimeSearch,
  getXanimeSearchSuggestion,
} from '../scraper/search.js';
import { getXanimeEpisodeServers, getXanimeEpisodeSources } from '../scraper/episode-sources.js';
import { isMediaUrl, proxyXanimeStream } from '../scraper/proxy.js';
import { proxyStream } from '../../hianime/scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { createProxyController, createSourcesController, createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('xanime');

const API_BASE = '/api/v2/xanime';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const xanimeHomeController = wrapController({ cacheKey: () => 'home', handler: () => getXanimeHome() });

export const xanimeScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getXanimeSchedule() });

export const xanimeBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getXanimeBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const xanimeGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getXanimeGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const xanimeSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getXanimeSearch({ q, page: pageParam(c) }),
  })(c);
};

export const xanimeSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getXanimeSearchSuggestion({ q }),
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

export const xanimeAnimeController = animeController('anime', getXanimeDetails);
export const xanimeEpisodesController = animeController('episodes', getXanimeEpisodes);
export const xanimeCharactersController = animeController('characters', getXanimeCharacters);
export const xanimeArtController = animeController('art', getXanimeArt);
export const xanimeIdsController = animeController('ids', getXanimeIds);

export const xanimeEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getXanimeEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  const proxied = (url, name) => `${origin}${PROXY_BASE_PATH}/${name}?url=${encodeURIComponent(url)}`;
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...data,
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

export const xanimeEpisodeSourcesController = createSourcesController(getXanimeEpisodeSources, withProxiedSources);

export const xanimeProxyController = createProxyController((url, c) =>
  isMediaUrl(url)
    ? proxyXanimeStream({ url, basePath: PROXY_BASE_PATH })
    : proxyStream({ url, referer: c.req.query('ref'), basePath: PROXY_BASE_PATH }),
);
