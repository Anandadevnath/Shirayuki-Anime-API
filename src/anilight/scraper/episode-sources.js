import { ANILIGHT_BASE_URL } from '../_shared.js';
import { fetchEpisodes } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { parseEpisode, resolveEmbedSources } from '../../utils/embed-sources.js';

const readServers = async (animeId, episode) => {
  const entry = (await fetchEpisodes(animeId)).find(({ number }) => number === episode);
  if (!entry) throw notFound(`Episode ${episode} not found on anilight`);
  const pool = (category) =>
    entry.embed_url?.[category]
      ? [{ name: 'MegaPlay', serverId: 'megaplay', category, embed: entry.embed_url[category] }]
      : [];
  return { sub: pool('sub'), dub: pool('dub') };
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnilightEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  return { episodeId: String(episode), episode, servers: await readServers(animeId, episode) };
};

export const getAnilightEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const servers = await readServers(animeId, episode);
  return resolveEmbedSources({ source: ANILIGHT_BASE_URL, episode, servers, category, server });
};
