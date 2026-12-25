import { MIRURO_BASE_URL, httpError, mediaGet, sharedGet } from '../_shared.js';
import { readEpisodes } from './anime.js';
import { allowHost } from './proxy.js';
import { isPlayable } from '../../anikage/scraper/episode-sources.js';
import { getSkipTimes } from '../../utils/aniskip.js';
import { notFound } from '../../utils/anime-shape.js';

// Upstream splits subbed streams into soft subs (ssub) and burned-in ones (sub).
const TRACKS = { sub: ['ssub', 'sub'], dub: ['dub'] };

// "cf01a14a6b…-cloudflare-3" -> "cloudflare", "vault-6-direct-3" -> "vault-6": the
// rest of an icarus name changes with every episode and track.
const serverName = (provider, name) =>
  provider === 'icarus' ? name.replace(/^cf[0-9a-f]{20,}-/, '').replace(/-(direct-)?\d+(-\d+)?$/, '') : name;

const readEpisode = async (animeId, ep) => {
  const number = Number(ep);
  if (!Number.isInteger(number) || number < 0) throw httpError('ep must be a number', 400);
  const { anime, path, episodes } = await readEpisodes(animeId);
  const episode = episodes.find((e) => e.episode_number === number);
  // Asking upstream for the streams of an unaired episode never gets an answer.
  if (!episode) throw notFound(`Episode ${number} not found or not aired yet`);
  const { tracks } = await sharedGet(`${path}/episodes/${number}/play`);

  const serversOf = (category) => {
    const servers = new Map();
    for (const name of TRACKS[category]) {
      for (const provider of tracks.find(({ track }) => track === name)?.providers || []) {
        for (const server of provider.servers) {
          const stream = server.streams.find(({ url, format }) => url && format === 'hls');
          // The others only have an iframe of another site.
          if (!stream || !server.headers?.Referer) continue;
          const label = serverName(provider.provider, server.server) + (name === 'sub' ? ' Hardsub' : '');
          const id = label.toLowerCase().replace(/\s+/g, '-');
          if (!servers.has(id)) {
            servers.set(id, { id, name: label, link: stream.url, referer: server.headers.Referer, provider });
          }
        }
      }
    }
    return [...servers.values()];
  };
  return { anime, episode, embed: `${MIRURO_BASE_URL}/watch/${anime.id}?ep=${number}`, serversOf };
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getMiruroEpisodeServers = async ({ animeId, ep }) => {
  const { episode, embed, serversOf } = await readEpisode(animeId, ep);
  const pool = (category) => serversOf(category).map(({ id, name }) => ({ name, serverId: id, category, embed }));
  return {
    episodeId: String(episode.episode_number),
    episode: episode.episode_number,
    servers: { sub: pool('sub'), dub: pool('dub') },
  };
};

// The servers of one provider can have different cuts of an episode. Their subtitle
// files then carry the same media id in the path as the stream.
const tracksOf = ({ link, provider }) => {
  const ids = link.match(/[0-9a-f]{24,}/g) || [];
  const all = provider.subtitles || [];
  const own = all.filter(({ file }) => ids.some((id) => file.includes(id)));
  const list = own.length ? own : all;
  // Upstream's default can be another language, such as Arabic. Forced tracks only cover signs.
  const english = list.filter(({ label }) => /^english/i.test(label) && !/forced/i.test(label));
  const preferred = english.find((t) => t.default) || english[0] || list.find((t) => t.default);
  // The subtitle hosts want the referer of the provider's first server, whichever server plays.
  const referer = provider.servers[0].headers?.Referer || MIRURO_BASE_URL;
  return list.map((t) => ({ file: t.file, label: t.label, kind: 'captions', default: t === preferred, referer }));
};

const skipTimesOf = async (anime, episode) => {
  const pick = (kind) => {
    const found = (episode.skip_times || []).find((s) => s.kind === kind);
    return found ? { start: Math.round(found.start_seconds), end: Math.round(found.end_seconds) } : null;
  };
  const own = { intro: pick('op'), outro: pick('ed') };
  return own.intro || own.outro
    ? own
    : getSkipTimes(Number(anime.external_ids?.mal?.[0]) || null, episode.episode_number);
};

export const getMiruroEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const { anime, episode, embed, serversOf } = await readEpisode(animeId, ep);
  const servers = serversOf(category);
  const wanted = servers.find(({ id }) => id === String(server || '').toLowerCase());

  // Without a valid `server`, take the first one that plays, in upstream's order.
  let found = null;
  for (const candidate of wanted ? [wanted] : servers) {
    const get = (url, options) => mediaGet(url, candidate.referer, options);
    if (await isPlayable(candidate.link, category, get)) {
      found = candidate;
      break;
    }
  }

  const tracks = found ? tracksOf(found) : [];
  for (const url of found ? [found.link, ...tracks.map(({ file }) => file)] : []) allowHost(url);
  const { intro, outro } = found ? await skipTimesOf(anime, episode) : { intro: null, outro: null };

  // Same keys/order as the hianime episode-sources response.
  return {
    source: MIRURO_BASE_URL,
    episodeId: String(episode.episode_number),
    category,
    server: found?.id ?? null,
    embed,
    streamResolved: Boolean(found),
    reason: found ? null : 'resolution-failed',
    note: found ? null : `No playable ${category} stream for this episode`,
    link: found?.link ?? null,
    tracks,
    intro,
    outro,
    referer: found?.referer ?? null,
  };
};
