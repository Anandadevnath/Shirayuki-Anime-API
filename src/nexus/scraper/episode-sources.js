import { NEXUS_BASE_URL } from '../_shared.js';
import { fetchAnime, fetchEpisodePage } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { megaplayServer, parseEpisode, resolveEmbedSources } from '../../utils/embed-sources.js';

const OWN_SERVER = 'Nexus';

const findEpisode = async (animeId, episode) => {
  // Gaps in the numbering can move an episode to a page next to the expected one.
  const expected = Math.ceil(episode / 50);
  for (const page of [expected, expected + 1, expected - 1].filter((n) => n > 0)) {
    const found = (await fetchEpisodePage(animeId, page)).data.find(({ number }) => number === episode);
    if (found) return found;
  }
  throw notFound(`Episode ${episode} not found on anime.nexus`);
};

const hasAudio = ({ video_meta: meta }, category) => {
  const languages = meta?.audio_languages || [];
  return category === 'dub' ? languages.includes('eng') : languages.some((language) => language !== 'eng');
};

// The site's own player sits behind a bot check, so megaplay is the server that streams.
const readServers = async (animeId, episode) => {
  const [entry, anime] = await Promise.all([findEpisode(animeId, episode), fetchAnime(animeId)]);
  const pool = (category) => {
    if (!hasAudio(entry, category)) return [];
    const own = { name: OWN_SERVER, serverId: OWN_SERVER.toLowerCase(), category };
    return anime.anilist_id ? [megaplayServer(anime.anilist_id, episode, category), own] : [own];
  };
  return { entry, servers: { sub: pool('sub'), dub: pool('dub') } };
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getNexusEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const { servers } = await readServers(animeId, episode);
  return { episodeId: String(episode), episode, servers };
};

// Same keys/order as the hianime episode-sources response. Without `link` the only source is `embed`,
// the episode's watch page.
export const getNexusEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const { entry, servers } = await readServers(animeId, episode);
  const wantsOwn = String(server || '').toLowerCase() === OWN_SERVER.toLowerCase();
  if (!wantsOwn || !servers[category].length) {
    const streams = { [category]: servers[category].filter(({ embed }) => embed) };
    const data = await resolveEmbedSources({ source: NEXUS_BASE_URL, episode, servers: streams, category });
    if (data.streamResolved || !servers[category].length) return data;
  }
  return {
    source: NEXUS_BASE_URL,
    episodeId: String(episode),
    category,
    server: OWN_SERVER,
    embed: `${NEXUS_BASE_URL}/watch/${entry.id}/${entry.slug}`,
    streamResolved: false,
    note: 'This server only plays on anime.nexus. Open the provider embed to watch and pick the audio there.',
    link: null,
    tracks: [],
    intro: null,
    outro: null,
  };
};
