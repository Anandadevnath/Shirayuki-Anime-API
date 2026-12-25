import {
  getNexusArt,
  getNexusCharacters,
  getNexusDetails,
  getNexusEpisodes,
  getNexusIds,
  getNexusSeasons,
} from '../scraper/anime.js';
import { getNexusHome, getNexusSchedule } from '../scraper/home.js';
import {
  getNexusBrowse,
  getNexusGenre,
  getNexusSearch,
  getNexusSearchSuggestion,
} from '../scraper/search.js';
import { getNexusEpisodeServers, getNexusEpisodeSources } from '../scraper/episode-sources.js';
import { getRequestOrigin } from '../../utils/request-origin.js';
import { proxyStream } from '../../hianime/scraper/proxy.js';
import { createProxyController, createSourcesController, createWrapController } from '../../utils/controller.js';

const wrapController = createWrapController('nexus');

const API_BASE = '/api/v2/nexus';
const PROXY_BASE_PATH = `${API_BASE}/proxy`;

const pageParam = (c) => Math.max(1, Number.parseInt(c.req.query('page'), 10) || 1);

export const nexusHomeController = wrapController({ cacheKey: () => 'home', handler: () => getNexusHome() });

export const nexusScheduleController = wrapController({ cacheKey: () => 'schedule', handler: () => getNexusSchedule() });

export const nexusBrowseController = wrapController({
  cacheKey: (c) => `browse:${c.req.param('category')}:${pageParam(c)}`,
  handler: (c) => getNexusBrowse({ category: c.req.param('category'), page: pageParam(c) }),
});

export const nexusGenreController = wrapController({
  cacheKey: (c) => `genre:${c.req.param('genre')}:${pageParam(c)}`,
  handler: (c) => getNexusGenre({ genre: c.req.param('genre'), page: pageParam(c) }),
});

export const nexusSearchController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search:${q.toLowerCase()}:${pageParam(c)}`,
    handler: () => getNexusSearch({ q, page: pageParam(c) }),
  })(c);
};

export const nexusSearchSuggestionController = async (c) => {
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ success: false, error: 'q query parameter is required' }, 400);
  return wrapController({
    cacheKey: () => `search-suggestion:${q.toLowerCase()}`,
    handler: () => getNexusSearchSuggestion({ q }),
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

export const nexusAnimeController = animeController('anime', getNexusDetails);
export const nexusEpisodesController = animeController('episodes', getNexusEpisodes);
export const nexusSeasonsController = animeController('seasons', getNexusSeasons);
export const nexusCharactersController = animeController('characters', getNexusCharacters);
export const nexusArtController = animeController('art', getNexusArt);
export const nexusIdsController = animeController('ids', getNexusIds);

export const nexusEpisodeServersController = async (c) => {
  const animeId = c.req.query('animeId') || c.req.query('animeEpisodeId');
  const ep = c.req.query('ep');
  if (!animeId || !ep) {
    return c.json({ success: false, error: 'animeId and ep query parameters are required' }, 400);
  }
  return wrapController({
    cacheKey: () => `servers:${animeId}:${ep}`,
    handler: () => getNexusEpisodeServers({ animeId, ep }),
  })(c);
};

// ---- sources (hianime-shaped) ------------------------------------------------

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

export const nexusEpisodeSourcesController = createSourcesController(getNexusEpisodeSources, withProxiedSources);

export const nexusProxyController = createProxyController((url, c) =>
  proxyStream({ url, referer: c.req.query('ref'), basePath: PROXY_BASE_PATH }),
);
