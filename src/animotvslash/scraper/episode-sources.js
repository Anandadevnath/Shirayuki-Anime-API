import { ANIMOTVSLASH_BASE_URL } from '../_shared.js';
import { fetchEmbeds, fetchEpisodes } from './anime.js';
import { notFound } from '../../utils/anime-shape.js';
import { parseEpisode, resolveEmbedSources } from '../../utils/embed-sources.js';

const readServers = async (animeId, episode) => {
  const entry = (await fetchEpisodes(animeId)).find((item) => item.episode === episode);
  if (!entry?.url) throw notFound(`Episode ${episode} not found on animotvslash`);
  return (await fetchEmbeds(entry.url)).servers;
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnimotvslashEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  return { episodeId: String(episode), episode, servers: await readServers(animeId, episode) };
};

export const getAnimotvslashEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const servers = await readServers(animeId, episode);
  return resolveEmbedSources({ source: ANIMOTVSLASH_BASE_URL, episode, servers, category, server });
};
