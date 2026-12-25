import { ANIPM_BASE_URL, apiGet } from '../_shared.js';
import { fetchAnime } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { parseEpisode } from '../../utils/embed-sources.js';

const SERVER = 'AniPM';

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnipmEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const entry = ((await fetchAnime(animeId)).episodes || []).find(({ number }) => number === episode);
  if (!entry) throw notFound(`Episode ${episode} not found on anipm`);
  const pool = (category) => (entry[category] ? [{ name: SERVER, serverId: SERVER.toLowerCase(), category }] : []);
  return { episodeId: String(episode), episode, servers: { sub: pool('sub'), dub: pool('dub') } };
};

const toSkip = (range) => (range?.end ? { start: Math.round(range.start), end: Math.round(range.end) } : null);

// Same keys/order as the hianime episode-sources response, but the source is anipm's own player
// page: Cloudflare answers 403 when a server asks that player for its playlist. The page also
// refuses to load in an iframe of another site, so it has to be opened directly.
export const getAnipmEpisodeSources = async ({ animeId, ep, category = 'sub', origin = '' }) => {
  const episode = parseEpisode(ep);
  const { servers } = await getAnipmEpisodeServers({ animeId, ep });
  const play = new URLSearchParams({ animeId, ep: String(episode), category });
  const base = { source: ANIPM_BASE_URL, episodeId: String(episode), category };
  if (!servers[category].length) {
    return { ...base, server: null, embed: null, streamResolved: false, note: `No ${category} stream for this episode`, sources: [] };
  }

  const { routeId } = await fetchAnime(animeId);
  const boot = await apiGet(`/playback-bootstrap/settlar/${encodeURIComponent(routeId)}`, { ep: episode, lang: category, core: 0 });
  // Upstream falls back to the other language on its own.
  if (!boot.settlarSelection || boot.effectiveLanguage !== category) {
    throw notFound(`anipm has no ${category} player for episode ${episode}`);
  }
  const { embedUrl } = await apiGet('/settlar/session', {
    selection: boot.settlarSelection,
    provider: 'anipm',
    ep: episode,
    channel: category,
    telemetry: 0,
  });
  return {
    ...base,
    server: SERVER,
    embed: embedUrl,
    streamResolved: false,
    note: 'anipm only plays in its own player. Open the provider embed to watch.',
    link: null,
    tracks: [],
    intro: toSkip(boot.skip?.op),
    outro: toSkip(boot.skip?.ed),
    sources: [{ url: embedUrl, type: 'embed', quality: 'auto', browserOnly: true, proxyM3u8: `${origin}/api/v2/anipm/play?${play}`, embeddedUrl: embedUrl }],
  };
};
