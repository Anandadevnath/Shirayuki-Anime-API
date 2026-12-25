import { ANIMEFRENZY_BASE_URL, parseId, readValue, sharedGet } from '../_shared.js';
import { resolveFlixcloud } from '../../reanime/scraper/flixcloud.js';
import { getSkipTimes } from '../../utils/aniskip.js';
import { parseEpisode } from '../../utils/embed-sources.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { notFound } from '../../utils/anime-shape.js';

const FLIXCLOUD_RE = /^https:\/\/flixcloud\.cc\/e\//;

// The watch page lists the servers of an episode; they are flixcloud embeds, like reanime's.
const readServers = async (animeId, episode) => {
  const listed = readValue(await sharedGet(`/watch/${parseId(animeId)}/${episode}`), 'initialServers') || [];
  const pool = (category) =>
    listed
      .filter(({ dataType, dataLink }) => dataType === category && FLIXCLOUD_RE.test(dataLink || ''))
      .map(({ serverName, dataLink }) => ({
        name: serverName,
        serverId: serverName.toLowerCase(),
        category,
        embed: dataLink,
      }));
  const servers = { sub: pool('sub'), dub: pool('dub') };
  if (!servers.sub.length && !servers.dub.length) throw notFound(`Episode ${episode} not found on animefrenzy`);
  return servers;
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnimefrenzyEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  return { episodeId: String(episode), episode, servers: await readServers(animeId, episode) };
};

const readSkipTimes = async (animeId, episode) => {
  const { malId } = await getExternalIds({ anilistId: parseId(animeId) });
  return getSkipTimes(malId, episode);
};

export const getAnimefrenzyEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const [servers, skip] = await Promise.all([
    readServers(animeId, episode),
    readSkipTimes(animeId, episode).catch(() => ({ intro: null, outro: null })),
  ]);
  const pool = servers[category];
  const wanted = String(server || '').toLowerCase();
  const picked = pool.filter(({ serverId }) => serverId === wanted);

  let found = null;
  let used = null;
  let failure = null;
  for (const candidate of picked.length ? picked : pool) {
    try {
      found = await resolveFlixcloud(candidate.embed);
      used = candidate;
      break;
    } catch (error) {
      failure = error.message;
    }
  }

  // Same keys/order as the hianime episode-sources response, plus the key that
  // the controller moves into the proxy url.
  return {
    source: ANIMEFRENZY_BASE_URL,
    episodeId: String(episode),
    category,
    server: used?.name ?? null,
    embed: used?.embed ?? pool[0]?.embed ?? null,
    streamResolved: Boolean(found),
    reason: found ? null : 'resolution-failed',
    note: found ? null : failure || `No ${category} stream for this episode`,
    link: found?.url ?? null,
    tracks: found?.tracks ?? [],
    intro: skip.intro,
    outro: skip.outro,
    referer: null,
    playlistKey: found?.playlistKey?.toString('base64') ?? null,
  };
};
