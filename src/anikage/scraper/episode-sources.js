import { ANIKAGE_BASE_URL, apiGet, httpError, isMediaUrl, mediaGet, mediaUrl, sharedGet } from '../_shared.js';
import { animePath, fetchAnikageAnime } from './anime.js';
import { hasEnglishAudio } from './proxy.js';
import { notFound } from '../../utils/anime-shape.js';

const PROBE_TIMEOUT_MS = 8000;

const parseEpisode = (ep) => {
  const episode = Number(ep);
  if (!Number.isInteger(episode) || episode < 1) throw httpError('ep must be a positive integer', 400);
  return episode;
};

const watchPage = (animeId, episode) => `${ANIKAGE_BASE_URL}/anime/watch/${encodeURIComponent(animeId)}?ep=${episode}`;

// Servers with `embed` or `urls` are iframes of other sites and never return a stream.
const readEpisode = async (animeId, episode) => {
  const [data, anime] = await Promise.all([
    sharedGet(`${animePath(animeId)}/episodes/${episode}/servers`),
    fetchAnikageAnime(animeId),
  ]);
  // Upstream answers for these too, with the episode of another season.
  if (anime.status === 'NOT_YET_RELEASED') throw notFound('This anime has not aired yet');
  return {
    servers: (data?.servers || []).filter(({ embed, urls }) => !embed && !urls),
    // Upstream lists every server as dubbed, even for episodes that have no dub yet.
    hasDub: episode <= (anime.dubCount || 0),
  };
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getAnikageEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const { servers, hasDub } = await readEpisode(animeId, episode);
  const embed = watchPage(animeId, episode);
  const pool = (category) =>
    servers
      .filter(({ subTypes }) => !subTypes || subTypes.includes(category))
      .map(({ id }) => ({ name: id[0].toUpperCase() + id.slice(1), serverId: id, category, embed }));
  return {
    episodeId: String(episode),
    episode,
    servers: { sub: pool('sub'), dub: hasDub ? pool('dub') : [] },
  };
};

const firstUri = (playlist) => playlist.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#'));

const readPlaylist = async (url, get) => {
  const { status, data } = await get(url, { responseType: 'text', timeout: PROBE_TIMEOUT_MS });
  return status === 200 && String(data).startsWith('#EXTM3U') ? data : null;
};

// A server can give a playlist whose segments all fail, so follow it down to the first segment.
// `get(url, options)` sends the headers that the stream host wants.
export const isPlayable = async (url, category, get = mediaGet) => {
  try {
    const master = await readPlaylist(url, get);
    if (!master) return false;
    if (category === 'dub' && master.includes('TYPE=AUDIO') && !hasEnglishAudio(master)) return false;
    let playlist = master;
    let base = url;
    if (master.includes('#EXT-X-STREAM-INF')) {
      base = new URL(firstUri(master), url).toString();
      playlist = await readPlaylist(base, get);
    }
    const segment = playlist && firstUri(playlist);
    if (!segment) return false;
    // The status is enough, so do not download the segment.
    const { status, data } = await get(new URL(segment, base).toString(), {
      responseType: 'stream',
      timeout: PROBE_TIMEOUT_MS,
    });
    data.destroy();
    return status === 200;
  } catch {
    return false; // timeout or network error
  }
};

// The first stream of one server that plays, or null.
const resolveServer = async ({ animeId, episode, category, server }) => {
  const data = await apiGet(`${animePath(animeId)}/episodes/${episode}/sources`, {
    provider: server,
    lang: category,
    server,
  });
  for (const { url } of data?.sources || []) {
    const link = mediaUrl(url);
    if (isMediaUrl(link) && (await isPlayable(link, category))) return { ...data, link };
  }
  return null;
};

export const getAnikageEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const { servers, hasDub } = await readEpisode(animeId, episode);
  const ids = category === 'dub' && !hasDub ? [] : servers.map(({ id }) => id);
  const wanted = String(server || '').toLowerCase();
  // Without a valid `server`, take the first one that plays, in upstream's order.
  const candidates = ids.includes(wanted) ? [wanted] : ids;

  let found = null;
  let used = null;
  let failure = null;
  // One at a time: upstream allows about 15 source requests per minute.
  for (const id of candidates) {
    try {
      found = await resolveServer({ animeId, episode, category, server: id });
    } catch (error) {
      if (error.status === 429) throw error;
      failure = error.message;
    }
    if (found) {
      used = id;
      break;
    }
  }

  // Same keys/order as the hianime episode-sources response.
  return {
    source: ANIKAGE_BASE_URL,
    episodeId: String(episode),
    category,
    server: used,
    embed: watchPage(animeId, episode),
    streamResolved: Boolean(found),
    reason: found ? null : 'resolution-failed',
    note: found ? null : failure || `No playable ${category} stream for this episode`,
    link: found?.link ?? null,
    tracks: (found?.subtitles || []).map(({ file, label, kind, default: isDefault }) => ({
      file: mediaUrl(file),
      label,
      kind: kind || 'captions',
      default: Boolean(isDefault),
    })),
    intro: found?.intro ?? null,
    outro: found?.outro ?? null,
    referer: null,
  };
};
