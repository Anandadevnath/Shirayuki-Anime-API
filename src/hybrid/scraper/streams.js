import { Readable } from 'node:stream';
import { PROVIDERS, STREAM_ORDER, bestOf, byHealth, coolDown, createMemo, firstOf, toEpisodeId, withTimeout } from '../_shared.js';
import { requireMatch } from './match.js';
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

// "1080p" from the playlist, or null when it does not say.
const readQuality = async (api, url) => {
  try {
    const { data } = await proxyGet(api)(url, { responseType: 'text', timeout: 3000 });
    const heights = [...data.matchAll(/RESOLUTION=\d+x(\d+)/g)].map(([, height]) => Number(height));
    return heights.length ? `${Math.max(...heights)}p` : null;
  } catch {
    return null;
  }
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
  const quality = await readQuality(api, url);
  return {
    episodeId: toEpisodeId(anime.key, ep),
    category,
    provider,
    quality,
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

const heightOf = ({ quality }) => Number.parseInt(quality, 10) || 0;
// Subtitles matter as much as the step from 720p to 1080p. Without them they are burned in, or missing.
const hasSubtitles = ({ category, tracks }) => category === 'dub' || tracks.length > 0;
const scoreOf = (data, index) =>
  Math.min(heightOf(data), 1080) + (hasSubtitles(data) ? 360 : 0) + (data.intro ? 60 : 0) - index;

const bestSources = (api, params) => {
  const order = byHealth([...new Set([params.anime.provider || STREAM_ORDER[0], ...STREAM_ORDER])], STREAM);
  return bestOf(
    order.map((provider) => () => readSources(api, params, { provider })),
    { width: 3, grace: 1500, score: scoreOf, enough: (data) => heightOf(data) >= 1080 && hasSubtitles(data) && Boolean(data.intro) },
  );
};

// The best stream of all providers. With `server`, that one, unless it is dead or slow: then the best other one,
// marked with `switched`.
export const getHybridEpisodeSources = (api, { anime, ep, category, server }) => {
  const params = { anime, ep, category };
  const key = [api.origin, anime.key, ep, category, server?.provider, server?.server].join('|');
  return sourcesMemo(key, () => {
    if (!server) return bestSources(api, params);
    return firstOf(
      [
        () => readSources(api, params, server),
        async () => ({ ...(await bestSources(api, params)), switched: true }),
      ],
      { delay: 5000 },
    );
  });
};

// ---- servers -----------------------------------------------------------------

const SERVERS_TIMEOUT_MS = 4000;
const AUTO = { name: 'Auto', serverId: 'auto' };

const readServers = async (api, anime, ep, provider) => {
  const { id } = await requireMatch(api, anime, provider);
  const { servers } = await api.get(provider, `/episode/servers?${query({ animeEpisodeId: id, ep })}`);
  const list = (category) =>
    [...new Set((servers?.[category] || []).map((s) => s.name || s.id))]
      .filter((name) => name.toLowerCase() !== provider) // the site's own player, which only opens in a browser
      .map((name) => ({ name: `${PROVIDERS[provider].name} ${name}`, serverId: `${provider}:${name}`, category, provider }));
  return { sub: list('sub'), dub: list('dub') };
};

const findServers = async (api, { anime, ep }) => {
  let late = false;
  const order = [...new Set([anime.provider || STREAM_ORDER[0], ...STREAM_ORDER])];
  const found = await Promise.all(
    order.map((provider) =>
      withTimeout(readServers(api, anime, ep, provider), SERVERS_TIMEOUT_MS, provider).catch((err) => {
        late ||= Boolean(err.timeout);
        return { sub: [], dub: [] };
      }),
    ),
  );
  const rows = (category) => {
    const list = found.flatMap((servers) => servers[category]);
    return list.length ? [{ ...AUTO, category }, ...list] : [];
  };
  const servers = { sub: rows('sub'), dub: rows('dub') };
  if (!servers.sub.length && !servers.dub.length) throw notFound('No provider has this episode');
  return { late, data: { episodeId: toEpisodeId(anime.key, ep), episode: ep, servers } };
};

// A late provider goes on in the background, so ask again soon: its answer is then cached.
const serversMemo = createMemo(({ late }) => (late ? 5 : 60) * 1000, 500);

// Every server of every provider that has the episode. Providers that take over 4 seconds are left out.
export const getHybridEpisodeServers = async (api, { anime, ep }) =>
  (await serversMemo(`${anime.key}|${ep}`, () => findServers(api, { anime, ep }))).data;
