import { NEXUS_BASE_URL } from '../_shared.js';
import { fetchEpisodePage } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { parseEpisode } from '../../utils/embed-sources.js';

const SERVER = 'Nexus';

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

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getNexusEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const entry = await findEpisode(animeId, episode);
  const pool = (category) =>
    hasAudio(entry, category) ? [{ name: SERVER, serverId: SERVER.toLowerCase(), category }] : [];
  return { episodeId: String(episode), episode, servers: { sub: pool('sub'), dub: pool('dub') } };
};

// Same keys/order as the hianime episode-sources response, but the source is the site's watch page:
// its player sits behind a bot check, so there is no playlist to give.
export const getNexusEpisodeSources = async ({ animeId, ep, category = 'sub', origin = '' }) => {
  const episode = parseEpisode(ep);
  const entry = await findEpisode(animeId, episode);
  const available = hasAudio(entry, category);
  const watchUrl = `${NEXUS_BASE_URL}/watch/${entry.id}/${entry.slug}`;
  const play = new URLSearchParams({ animeId, ep: String(episode), category });
  return {
    source: NEXUS_BASE_URL,
    episodeId: String(episode),
    category,
    server: available ? SERVER : null,
    embed: available ? watchUrl : null,
    streamResolved: false,
    note: available
      ? 'anime.nexus only plays on its own site. Open the provider embed to watch and pick the audio there.'
      : `No ${category} audio for this episode`,
    link: null,
    tracks: [],
    intro: null,
    outro: null,
    sources: available
      ? [{ url: watchUrl, type: 'embed', quality: 'auto', browserOnly: true, proxyM3u8: `${origin}/api/v2/nexus/play?${play}`, embeddedUrl: watchUrl }]
      : [],
  };
};
