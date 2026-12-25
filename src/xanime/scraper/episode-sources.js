import { axios } from '../../utils/scrapper-deps.js';
import { XANIME_BASE_URL, pageGet, readPageState } from '../_shared.js';
import { isMediaUrl, mediaGet } from './proxy.js';
import { DEFAULT_UA } from '../../hianime/scraper/_shared.js';
import { isPlayable } from '../../anikage/scraper/episode-sources.js';
import { badRequest, notFound } from '../../utils/anime-shape.js';
import { megaplayServer, resolveEmbedSources } from '../../utils/embed-sources.js';

const LIST_PAGE_SIZE = 50;

// What the site's own episode list asks for. Upstream never gives more than 50 per page.
const EPISODES_QUERY = `query get_q01($select: AnimesEpisodesList_Select) {
  get_q01(select: $select) { items { data { ep_index ep_sub_index epPath } } }
}`;

const fetchEpisodePaths = async (titleNumber, page) => {
  const res = await axios.post(
    `${XANIME_BASE_URL}/z2/`,
    {
      query: EPISODES_QUERY,
      variables: { select: { ani_id: titleNumber, init: LIST_PAGE_SIZE, size: LIST_PAGE_SIZE, page } },
    },
    { proxy: false, timeout: 20000, headers: { 'User-Agent': DEFAULT_UA, Referer: `${XANIME_BASE_URL}/` } },
  );
  return (res.data?.data?.get_q01?.items || []).map(({ data }) => ({
    // Specials come as 17 and 5 for "17.5".
    episode: Number(data.ep_sub_index ? `${data.ep_index}.${data.ep_sub_index}` : data.ep_index),
    path: data.epPath,
  }));
};

const parseEpisode = (ep) => {
  if (!/^\d+(\.\d+)?$/.test(String(ep || ''))) throw badRequest('ep must be a number like 1 or 17.5');
  return Number(ep);
};

const findEpisode = async (animeId, episode) => {
  const titleNumber = String(animeId).match(/^\d+/)?.[0];
  if (!titleNumber) throw badRequest('animeId must look like "88514-one-piece"');
  // Specials and gaps in the numbering can move an episode to a page next to the expected one.
  const expected = Math.max(1, Math.ceil(episode / LIST_PAGE_SIZE));
  for (const page of [expected, expected + 1, expected - 1].filter((n) => n > 0)) {
    const found = (await fetchEpisodePaths(titleNumber, page)).find((item) => item.episode === episode);
    if (found) return found.path;
  }
  throw notFound(`Episode ${episode} not found on xanime`);
};

const toSkip = (range) => (range?.end ? { start: range.start ?? 0, end: range.end } : null);

// The episode page carries its servers with their playlists in the page state.
const readServers = async (animeId, episode) => {
  const { find, resolve } = readPageState(await pageGet(await findEpisode(animeId, episode)));
  const servers = { sub: [], dub: [] };
  for (const source of find('souPath').map(resolve)) {
    const pool = servers[source.src_type];
    if (!pool || !isMediaUrl(source.souPath)) continue;
    const name = source.src_name || 'Server';
    const same = pool.filter((server) => server.name.replace(/ \d+$/, '') === name).length;
    const label = same ? `${name} ${same + 1}` : name;
    pool.push({
      name: label,
      serverId: label.toLowerCase().replace(/\s+/g, '-'),
      category: source.src_type,
      link: source.souPath,
      tracks: (source.track || [])
        .filter(({ kind, trackPath }) => kind !== 'thumbnails' && isMediaUrl(trackPath))
        .map((track) => ({ file: track.trackPath, label: track.label, kind: track.kind, default: Boolean(track.default) })),
      intro: toSkip(source.jump?.intro),
      outro: toSkip(source.jump?.outro),
    });
  }
  // megaplay has subtitle files for episodes whose own servers have none. It knows no specials like 17.5.
  const anilistId = Number(find('al_id').map(resolve)[0]?.al_id) || null;
  if (anilistId && Number.isInteger(episode)) {
    for (const [category, pool] of Object.entries(servers)) {
      if (pool.length) pool.push(megaplayServer(anilistId, episode, category));
    }
  }
  return servers;
};

// Same shape as hianime /episode/servers: { sub: [...], dub: [...] }.
export const getXanimeEpisodeServers = async ({ animeId, ep }) => {
  const episode = parseEpisode(ep);
  const { sub, dub } = await readServers(animeId, episode);
  const toServer = ({ name, serverId, category }) => ({ name, serverId, category });
  return { episodeId: String(episode), episode, servers: { sub: sub.map(toServer), dub: dub.map(toServer) } };
};

// Same keys/order as the hianime episode-sources response.
export const getXanimeEpisodeSources = async ({ animeId, ep, category = 'sub', server }) => {
  const episode = parseEpisode(ep);
  const pool = (await readServers(animeId, episode))[category];
  const wanted = String(server || '').toLowerCase();
  const picked = pool.find(({ serverId }) => serverId === wanted);
  const megaplay = () =>
    resolveEmbedSources({
      source: XANIME_BASE_URL,
      episode,
      servers: { [category]: pool.filter(({ embed }) => embed) },
      category,
    });
  if (picked?.embed) {
    const data = await megaplay();
    if (data.streamResolved) return data;
  }

  // Without a wanted server, one with subtitles goes first.
  const own = pool.filter(({ link }) => link).sort((a, b) => Boolean(b.tracks.length) - Boolean(a.tracks.length));
  let used = null;
  for (const candidate of picked?.link ? [picked] : own) {
    if (await isPlayable(candidate.link, category, mediaGet)) {
      used = candidate;
      break;
    }
  }
  if (!picked && !used?.tracks.length) {
    const data = await megaplay();
    if (data.streamResolved && (data.tracks.length || !used)) return data;
  }
  return {
    source: XANIME_BASE_URL,
    episodeId: String(episode),
    category,
    server: used?.name ?? null,
    embed: null,
    streamResolved: Boolean(used),
    reason: used ? null : 'resolution-failed',
    note: used ? null : pool.length ? 'No server of this episode plays' : `No ${category} stream for this episode`,
    link: used?.link ?? null,
    tracks: used?.tracks ?? [],
    intro: used?.intro ?? null,
    outro: used?.outro ?? null,
    referer: null,
  };
};
