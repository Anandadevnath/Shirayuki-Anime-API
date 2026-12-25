import { badRequest } from '../utils/anime-shape.js';

// Every provider the hybrid can use, best streams first. The lowercase name is the provider's id.
// The first three have different stream hosts, because they are compared first.
// `direct`: `link` plays with `referer` alone. The other links need the provider's own proxy.
// `checked`: the provider itself already loads a segment before it answers.
export const PROVIDERS = {
  hianime: { name: 'HiAnime', direct: true },
  animex: { name: 'AnimeX', direct: true },
  reanime: { name: 'ReAnime' },
  anikoto: { name: 'Anikoto', direct: true },
  miruro: { name: 'Miruro', checked: true },
  anikage: { name: 'Anikage', checked: true },
  anv: { name: 'ANV', checked: true },
  xanime: { name: 'Xanime' },
  nexus: { name: 'Nexus' },
  animefrenzy: { name: 'AnimeFrenzy' },
  anilight: { name: 'AniLight' },
  animotvslash: { name: 'AnimoTVSlash' },
  anipm: { name: 'AniPM' },
};
export const STREAM_ORDER = Object.keys(PROVIDERS);
// hianime first, because its ids are the hybrid's own; then the most complete catalogs.
export const LIST_ORDER = [
  'hianime', 'anikoto', 'animex', 'reanime', 'miruro', 'anikage', 'anilight',
  'anipm', 'nexus', 'anv', 'xanime', 'animotvslash', 'animefrenzy',
];

const isProvider = (name) => Object.hasOwn(PROVIDERS, name);
const ID_RE = /^\w[\w.-]{0,199}$/;

// ---- ids ---------------------------------------------------------------------
// "one-piece-1" is a hianime id, "21" an AniList id, and "animex~one-piece-21" an id of that provider.
// They carry everything needed to resolve them, because instances share no memory.

export const parseAnimeId = (value) => {
  const [, prefix, rest] = /^([a-z]+)~(.+)$/.exec(value || '') || [null, null, value];
  if (!ID_RE.test(rest || '') || (prefix && !isProvider(prefix))) throw badRequest(`Invalid anime id "${value || ''}"`);
  if (!prefix && /^\d+$/.test(rest)) return { key: value, provider: null, id: null, anilistId: Number(rest) };
  return { key: value, provider: prefix || 'hianime', id: rest };
};

export const toAnimeId = (provider, id) => (provider === 'hianime' ? id : `${provider}~${id}`);

export const toEpisodeId = (animeKey, ep) => `${animeKey}~${ep}`;

// Accepts `episodeId` alone, or `animeId`/`animeEpisodeId` with `ep`.
export const parseEpisodeQuery = ({ episodeId, animeId, animeEpisodeId, ep }) => {
  const [, fromId, epFromId] = /^(.+)~(\d+(?:\.\d+)?)$/.exec(episodeId || '') || [];
  const anime = animeId || animeEpisodeId || fromId;
  const number = ep || epFromId;
  if (!anime || !/^\d+(\.\d+)?$/.test(number || '')) {
    throw badRequest('episodeId from /anime/:animeId/episodes, or animeId and ep, is required');
  }
  return { anime: parseAnimeId(anime), ep: Number(number) };
};

// "auto", "animex", "animex:nero", or the same as shown in a server's name ("AnimeX nero").
export const parseServer = (value) => {
  if (!value || /^auto$/i.test(value)) return null;
  const [, name, server] = /^([a-z]+)(?:[: ](.+))?$/i.exec(value) || [];
  const provider = name?.toLowerCase();
  if (!provider || !isProvider(provider)) throw badRequest(`Unknown server "${value}"`);
  return { provider, server };
};

// Prefix the anime ids in a provider's answer. People have ids too, and those stay as they are.
const PEOPLE_KEYS = new Set(['characters', 'voiceActor']);
export const stampIds = (provider, value) => {
  if (Array.isArray(value)) return value.map((item) => stampIds(provider, item));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => {
      if (PEOPLE_KEYS.has(key)) return [key, v];
      return [key, key === 'id' && v ? toAnimeId(provider, v) : stampIds(provider, v)];
    }),
  );
};

// A name without case, accents, spaces and punctuation.
export const norm = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// AniList's cover files are named after the title's id (bx154587-qQTz.jpg), and many providers use them.
export const posterAnilistId = (poster) => Number(/\/(?:bx|nx|b)(\d+)-\w+\.\w+/.exec(poster || '')?.[1]) || null;

// ---- calls -------------------------------------------------------------------

export const withTimeout = (promise, ms, what) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`${what} timed out`), { status: 504, timeout: true })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const CALL_TIMEOUT_MS = 8000;
// Some providers build these from many pages, so being slow here does not mean that the site is down.
const SLOW_PATHS = /\/(schedule|seasons|recommendations|characters|art)(\?|$)/;
const SLOW_TIMEOUT_MS = 12_000;
const COOLDOWN_MS = 2 * 60 * 1000;
const cooling = new Map();

export const coolDown = (key) => cooling.set(key, Date.now() + COOLDOWN_MS);
const isCooling = (key) => cooling.get(key) > Date.now();

// Providers that just failed go last, but are still tried when nothing else answers.
export const byHealth = (order, kind = '') => {
  const bad = (p) => Number(isCooling(p) || isCooling(kind + p));
  return [...order].sort((a, b) => bad(a) - bad(b));
};

export const isOutage = ({ status }) => status === 403 || status === 429 || status === 500 || status >= 502;

export const isSiteDown = (err, path) => isOutage(err) && err.status !== 500 && !(err.timeout && SLOW_PATHS.test(path));

// Calls the other providers' routes inside this process, so their validation, caches and proxy urls are reused.
// `onProvisional` is called when an answer won only because a better provider was still busy.
export const createApi = (app, origin, onProvisional = () => {}) => {
  const { protocol, host } = new URL(origin);
  const headers = { 'x-forwarded-proto': protocol.slice(0, -1), 'x-forwarded-host': host };
  const request = async (path) => app.request(path, { headers });

  const get = async (provider, path, ms = SLOW_PATHS.test(path) ? SLOW_TIMEOUT_MS : CALL_TIMEOUT_MS) => {
    const load = async () => {
      const res = await request(`/api/v2/${provider}${path}`);
      const body = await res.json();
      if (body.success) return body.data;
      throw Object.assign(new Error(`${provider}: ${body.error || body.message}`), { status: res.status });
    };
    try {
      return await withTimeout(load(), ms, provider);
    } catch (err) {
      // A plain 500 can also be one title that a scraper cannot read.
      if (isSiteDown(err, path)) coolDown(provider);
      throw err;
    }
  };
  return { origin, request, get, onProvisional };
};

// ---- fallback ----------------------------------------------------------------

export const emptyResult = (result) => Object.assign(new Error('Nothing found'), { status: 404, result });

const MAX_EMPTY = 3;
const DEADLINE_MS = 11_000; // the frontend gives a stream 12 seconds, and a list 15

// The first task that succeeds. The next one starts when one fails, or when it takes longer than `delay`;
// after a failure, `width` of them run side by side. When every answer is empty, the first empty one is returned.
// An error marked `fatal` ends it, because no other task can do better.
export const firstOf = (tasks, { delay = 6500, width = 1, deadline = DEADLINE_MS, onProvisional } = {}) => {
  let timer;
  let done = false;
  const race = new Promise((resolve, reject) => {
    const errors = [];
    let next = 0;
    let running = 0;

    const giveUp = () => {
      const empty = errors.find((err) => err?.result);
      if (empty) resolve(empty.result);
      else reject(errors.find(Boolean) || new Error('No provider available'));
    };
    const launch = () => {
      clearTimeout(timer);
      if (done || next >= tasks.length) return;
      const i = next++;
      running++;
      tasks[i]().then((value) => {
        // An earlier task that has no error yet is still running.
        if (!done && tasks.slice(0, i).some((_, before) => !errors[before])) onProvisional?.();
        resolve(value);
      }, (err) => {
        running--;
        errors[i] = err;
        if (done) return;
        if (err.fatal) return reject(err);
        if (errors.filter((e) => e?.result).length >= MAX_EMPTY) return giveUp();
        while (running < width && next < tasks.length) launch();
        if (!running) giveUp();
      });
      timer = setTimeout(launch, delay);
    };
    if (tasks.length) launch();
    else giveUp();
  });
  return withTimeout(race, deadline, 'All providers').finally(() => {
    done = true;
    clearTimeout(timer);
  });
};

// Runs `width` tasks side by side, and the next one when one fails. After the first success the others get `grace` ms
// more, unless it is already `enough`. Then the highest `score(value, index)` wins.
export const bestOf = (tasks, { width, grace, score, enough, deadline = DEADLINE_MS }) =>
  new Promise((resolve, reject) => {
    const found = [];
    const errors = [];
    let next = 0;
    let running = 0;
    let done = false;
    let graceTimer;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(graceTimer);
      clearTimeout(deadlineTimer);
      if (found.length) resolve(found.reduce((a, b) => (b.score > a.score ? b : a)).value);
      else reject(errors.find(Boolean) || Object.assign(new Error('No provider answered in time'), { status: 504 }));
    };
    const deadlineTimer = setTimeout(finish, deadline);
    const launch = () => {
      const i = next++;
      running++;
      tasks[i]().then(
        (value) => {
          running--;
          found.push({ value, score: score(value, i) });
          if (enough(value) || !running) return finish();
          graceTimer ??= setTimeout(finish, grace);
        },
        (err) => {
          running--;
          errors[i] = err;
          if (err.fatal) return finish();
          if (!done && !found.length && next < tasks.length) launch();
          if (!running) finish();
        },
      );
    };
    while (running < width && next < tasks.length) launch();
    if (!tasks.length) finish();
  });

// Remembers a promise's value for `ttl(value)` ms and shares calls in flight. Errors are not kept.
export const createMemo = (ttl, maxSize = 2000) => {
  const entries = new Map();
  return (key, load) => {
    const hit = entries.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.promise;
    const entry = { expiresAt: Infinity };
    entry.promise = load().then(
      (value) => {
        entry.expiresAt = Date.now() + ttl(value);
        return value;
      },
      (err) => {
        if (entries.get(key) === entry) entries.delete(key);
        throw err;
      },
    );
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > maxSize) entries.delete(entries.keys().next().value);
    return entry.promise;
  };
};
