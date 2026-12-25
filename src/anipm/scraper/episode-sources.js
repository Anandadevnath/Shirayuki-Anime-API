import { ANIPM_BASE_URL, apiGet } from '../_shared.js';
import { fetchAnime } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { parseEpisode, resolveEmbedSources } from '../../utils/embed-sources.js';

const OWN_SERVER = 'AniPM';

// Cloudflare answers 403 when a server asks anipm's own player for its playlist. megaplay names
// episodes by AniList id, which anipm gives, so it is the server that streams.
const readServers = async (animeId, episode) => {
  const anime = await fetchAnime(animeId);
  const entry = (anime.episodes || []).find(({ number }) => number === episode);
  if (!entry) throw notFound(`Episode ${episode} not found on anipm`);
  const anilistId = Number(anime.anilistId) || null;
  const pool = (category) => {
    if (!entry[category]) return [];
    const own = { name: OWN_SERVER, serverId: OWN_SERVER.toLowerCase(), category };
    if (!anilistId) return [own];
    const embed = `https://megaplay.buzz/stream/ani/${anilistId}/${episode}/${category}`;
    return [{ name: 'MegaPlay', serverId: 'megaplay', category, embed }, own];
  };
  return { routeId: anime.routeId, servers: { sub: pool('sub'), dub: pool('dub') } };
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnipmEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const { servers } = await readServers(animeId, episode);
  return { episodeId: String(episode), episode, servers };
};

const toSkip = (range) => (range?.end ? { start: Math.round(range.start), end: Math.round(range.end) } : null);

// anipm's own player page. It refuses to load in an iframe of another site.
const ownPlayer = async (routeId, episode, category) => {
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
    source: ANIPM_BASE_URL,
    episodeId: String(episode),
    category,
    server: OWN_SERVER,
    embed: embedUrl,
    streamResolved: false,
    note: 'This server only plays in its own player. Open the provider embed to watch.',
    link: null,
    tracks: [],
    intro: toSkip(boot.skip?.op),
    outro: toSkip(boot.skip?.ed),
  };
};

// Same keys/order as the hianime episode-sources response. Without `link` the only source is `embed`.
export const getAnipmEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const { routeId, servers } = await readServers(animeId, episode);
  const wantsOwn = String(server || '').toLowerCase() === OWN_SERVER.toLowerCase();
  if (!wantsOwn || !servers[category].length) {
    const streams = { [category]: servers[category].filter(({ embed }) => embed) };
    const data = await resolveEmbedSources({ source: ANIPM_BASE_URL, episode, servers: streams, category });
    if (data.streamResolved || !servers[category].length) return data;
  }
  return ownPlayer(routeId, episode, category);
};
