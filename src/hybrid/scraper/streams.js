import { Readable } from 'node:stream';
import { PROVIDERS, STREAM_ORDER, byHealth, coolDown, createMemo, firstOf, toEpisodeId, withTimeout } from '../_shared.js';
import { findMatch, requireMatch } from './match.js';
import { isPlayable } from '../../anikage/scraper/episode-sources.js';
import { toVtt } from '../../miruro/scraper/subtitles.js';
import { badRequest, notFound } from '../../utils/anime-shape.js';

const STREAM = 'stream:'; // cooldown of a provider's streams, apart from its site
const query = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString();

// ---- sources -----------------------------------------------------------------

// Reads a proxied url through our own routes, as a player would.
const proxyGet = (api) => async (url, { responseType, timeout }) => {
  const { pathname, search } = new URL(url);
  const res = await withTimeout(api.request(pathname + search), timeout, 'Stream');
  if (responseType === 'text') return { status: res.status, data: await withTimeout(res.text(), timeout, 'Stream') };
  return { status: res.status, data: res.body ? Readable.fromWeb(res.body) : Readable.from([]) };
};

// Raw subtitle urls can need a referer or be ASS files, which browsers cannot read, so they go through /subtitles.vtt.
const readTracks = (provider, tracks, streamUrl) => {
  const { origin, searchParams } = new URL(streamUrl);
  return (tracks || [])
    .map(({ url, lang, format, ...track }) => ({ ...track, file: track.file || url, label: track.label || lang }))
    .filter(({ file }) => file && !/thumbnails/i.test(file)) // animex lists its preview images here too
    .map((track) => {
      if (track.file.startsWith(`${origin}/`)) return track;
      const params = query({ provider, url: track.file, ref: searchParams.get('ref') });
      return { ...track, file: `${origin}/api/v2/hybrid/subtitles.vtt?${params}` };
    });
};

// The provider's own proxy reads the file, so only the hosts that it allows can be reached.
export const getHybridSubtitles = async (api, { provider, url, ref }) => {
  if (!url || !Object.hasOwn(PROVIDERS, provider || '')) throw badRequest('provider and url query parameters are required');
  // anikoto has the same MegaPlay subtitles as hianime, but its proxy does not allow their host.
  const proxy = provider === 'anikoto' ? 'hianime' : provider;
  const res = await withTimeout(api.request(`/api/v2/${proxy}/proxy/subtitles.vtt?${query({ url, ref })}`), 10_000, 'Subtitles');
  if (!res.ok) throw Object.assign(new Error(`Subtitles answered ${res.status}`), { status: res.status });
  const vtt = toVtt(Buffer.from(await res.arrayBuffer()));
  if (!vtt) throw Object.assign(new Error('Not a subtitle file'), { status: 502 });
  return vtt;
};

const readSources = async (api, { anime, ep, category }, { provider, server }) => {
  const { id } = await requireMatch(api, anime, provider);
  const data = await api.get(provider, `/episode/sources?${query({ animeEpisodeId: id, ep, category, server })}`, 10_000);
  const url = data.sources?.[0]?.embeddedUrl;
  if (!url || data.streamResolved === false || data.browserOnly || data.sources[0].browserOnly) {
    throw notFound(data.reason || `${provider} has no stream for this episode`);
  }
  if (data.category && data.category !== category) throw notFound(`${provider} has no ${category} for this episode`);

  const { name, direct, checked } = PROVIDERS[provider];
  if (!checked && !(await isPlayable(url, category, proxyGet(api)))) {
    coolDown(STREAM + provider);
    throw Object.assign(new Error(`${provider}: the stream does not load`), { status: 502 });
  }
  return {
    episodeId: toEpisodeId(anime.key, ep),
    category,
    provider,
    server: data.server ? `${name} ${data.server}` : name,
    streamResolved: true,
    // `link` always plays: with `referer` when there is one, else as it is.
    link: direct && data.link ? data.link : url,
    referer: direct && data.link ? data.referer || new URL(url).searchParams.get('ref') : null,
    tracks: readTracks(provider, data.tracks, url),
    intro: data.intro ?? null,
    outro: data.outro ?? null,
    sources: data.sources,
  };
};

const sourcesMemo = createMemo(() => 60 * 1000, 500); // stream tokens are short-lived

// One server when `server` is given, else the first provider whose stream really loads.
export const getHybridEpisodeSources = (api, { anime, ep, category, server }) => {
  const params = { anime, ep, category };
  const key = [api.origin, anime.key, ep, category, server?.provider, server?.server].join('|');
  return sourcesMemo(key, () => {
    if (server) return readSources(api, params, server);
    const order = byHealth([...new Set([anime.provider || STREAM_ORDER[0], ...STREAM_ORDER])], STREAM);
    return firstOf(order.map((provider) => () => readSources(api, params, { provider })), { delay: 4500, width: 3 });
  });
};

// ---- servers -----------------------------------------------------------------

const MATCH_TIMEOUT_MS = 6000;
const AUTO = { name: 'Auto', serverId: 'auto' };

const ownServers = async (api, { provider, id }, ep) => {
  const { servers } = await api.get(provider, `/episode/servers?${query({ animeEpisodeId: id, ep })}`);
  const list = (category) =>
    (servers?.[category] || [])
      .map((s) => s.name || s.id)
      .filter((name) => name.toLowerCase() !== provider) // the site's own player, which only opens in a browser
      .map((name) => ({ name: `${PROVIDERS[provider].name} ${name}`, serverId: `${provider}:${name}`, category }));
  return { sub: list('sub'), dub: list('dub') };
};

// The first provider of a stream host that has the title. Its siblings would give the same files.
const matchFamily = async (api, anime, providers) => {
  for (const provider of providers) {
    const match = await findMatch(api, anime, provider).catch(() => null);
    if (match) return { provider, dub: match.dub };
  }
  return null;
};

export const getHybridEpisodeServers = async (api, { anime, ep }) => {
  const families = Map.groupBy(STREAM_ORDER, (p) => PROVIDERS[p].family);
  const [own, ...others] = await Promise.all([
    anime.provider ? ownServers(api, anime, ep).catch(() => null) : null,
    ...[...families.values()].map((providers) =>
      withTimeout(
        matchFamily(api, anime, providers.filter((p) => p !== anime.provider)),
        MATCH_TIMEOUT_MS,
        'Matching',
      ).catch(() => null),
    ),
  ]);
  // The own servers already cover their stream host.
  const covered = own && PROVIDERS[anime.provider].family;
  const found = others.filter((match) => match && PROVIDERS[match.provider].family !== covered);
  const rows = (category, matches) => {
    const list = [
      ...(own?.[category] || []),
      ...matches.map(({ provider }) => ({ name: PROVIDERS[provider].name, serverId: provider, category })),
    ];
    return list.length ? [{ ...AUTO, category }, ...list] : [];
  };
  // Some providers do not count their dubs, so then the title's own servers decide.
  const hasDub = ({ dub }) => (dub == null ? Boolean(own?.dub.length) : dub >= ep);
  const servers = { sub: rows('sub', found), dub: rows('dub', found.filter(hasDub)) };
  if (!servers.sub.length && !servers.dub.length) throw notFound('No provider has this episode');
  return { episodeId: toEpisodeId(anime.key, ep), episode: ep, servers };
};
