import {
  getAnimefrenzyArt,
  getAnimefrenzyCharacters,
  getAnimefrenzyDetails,
  getAnimefrenzyEpisodes,
  getAnimefrenzyIds,
  getAnimefrenzySeasons,
} from '../scraper/anime.js';
import { getAnimefrenzyHome } from '../scraper/home.js';
import { getAnimefrenzySearch, getAnimefrenzySearchSuggestion } from '../scraper/search.js';
import { getAnimefrenzyEpisodeSources, getAnimefrenzyEpisodeServers } from '../scraper/episode-sources.js';
import { proxyStream } from '../../reanime/scraper/proxy.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { createProxyController, createSourcesController, createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('animefrenzy');

const API_BASE = '/api/v2/animefrenzy';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const animefrenzyHomeController = wrapController({ cacheKey: () => 'home', handler: () => getAnimefrenzyHome() });

export const animefrenzySearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getAnimefrenzySearch({ q, page: pageParam(c) }),
  })(c);
};

export const animefrenzySearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getAnimefrenzySearchSuggestion({ q }),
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

export const animefrenzyAnimeController = animeController('anime', getAnimefrenzyDetails);
export const animefrenzyEpisodesController = animeController('episodes', getAnimefrenzyEpisodes);
export const animefrenzySeasonsController = animeController('seasons', getAnimefrenzySeasons);
export const animefrenzyCharactersController = animeController('characters', getAnimefrenzyCharacters);
export const animefrenzyArtController = animeController('art', getAnimefrenzyArt);
export const animefrenzyIdsController = animeController('ids', getAnimefrenzyIds);

export const animefrenzyEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getAnimefrenzyEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

const EMBED_REFERER = 'https://flixcloud.cc/';

const withProxiedSources = (c, data, params) => {
  const origin = getRequestOrigin(c);
  if (!data.link) return { ...data, sources: [] };
  // The playlist is encrypted, and one stream carries both languages, so a dub asks for English.
  const { playlistKey, ...rest } = data;
  const proxy = new URLSearchParams({ url: data.link, ref: EMBED_REFERER, key: playlistKey });
  if (data.category === 'dub') proxy.set('audio', 'eng');
  const play = new URLSearchParams({ animeId: params.animeId, ep: String(params.ep), category: data.category });
  if (data.server) play.set('server', data.server);
  return {
    ...rest,
    sources: [
      {
        url: data.link,
        type: 'm3u8',
        quality: 'auto',
        proxyM3u8: `${origin}${API_BASE}/play?${play.toString()}`,
        embeddedUrl: `${origin}${PROXY_BASE_PATH}?${proxy.toString()}`,
      },
    ],
  };
};

export const animefrenzyEpisodeSourcesController = createSourcesController(getAnimefrenzyEpisodeSources, withProxiedSources);

export const animefrenzyProxyController = createProxyController((url, c) =>
  proxyStream({
    url,
    referer: EMBED_REFERER,
    basePath: PROXY_BASE_PATH,
    playlistKey: c.req.query('key') ? Buffer.from(c.req.query('key'), 'base64') : null,
    audio: c.req.query('audio') === 'eng' ? 'eng' : null,
  }),
);
