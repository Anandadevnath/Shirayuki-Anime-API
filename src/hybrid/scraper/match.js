import { createMemo, firstOf } from '../_shared.js';
import { fetchTitle } from '../../utils/anilist.js';
import { notFound } from '../../utils/anime-shape.js';

// Finds the same title on another provider.

const DAY_MS = 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 10 * 60 * 1000;
const MAX_EPISODE_DRIFT = 2; // providers add a new episode at different times
const ANILIST_ID_PROVIDERS = new Set(['miruro', 'animefrenzy']);

export const norm = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const namesOf = ({ title, jname, aliases }) => [title, jname, ...(aliases || [])].map(norm).filter(Boolean);
const typeOf = ({ type }) => norm(type);
const countOf = ({ episodes: e }) => Math.max(e?.total || 0, e?.sub || 0, e?.dub || 0);

// AniList's cover files are named after the title's id (bx154587-qQTz.jpg), and many providers use them.
export const posterAnilistId = (poster) => Number(/\/(?:bx|nx|b)(\d+)-\w+\.\w+/.exec(poster || '')?.[1]) || null;

// Results worth a closer look, best first: { result, sure } where `sure` needs no further check.
export const pickCandidates = (target, results) => {
  const names = new Set(namesOf(target));
  const candidates = [];
  for (const result of results) {
    const posterId = posterAnilistId(result.poster);
    if (posterId && target.anilistId) {
      if (posterId === target.anilistId) candidates.push({ result, sure: true });
    } else if (namesOf(result).some((name) => names.has(name))) {
      candidates.push({ result, sure: false });
    }
  }
  // animotvslash lists a dub apart ("...-dub"), and its main entry has both.
  const rank = ({ result, sure }) => (sure ? 0 : 2) + (/-dub$/.test(result.id) ? 1 : 0);
  return candidates.sort((a, b) => rank(a) - rank(b)).slice(0, 2);
};

// Two shows can share a name (a remake, a movie), so compare ids and, without ids, the type and length.
export const isSameTitle = (target, result, ids) => {
  for (const key of ['anilistId', 'malId']) {
    if (target[key] && ids?.[key]) return target[key] === ids[key];
  }
  const [a, b] = [typeOf(target), typeOf(result)];
  if (a && b && a !== b) return false;
  const [x, y] = [countOf(target), countOf(result)];
  return !x || !y || Math.abs(x - y) <= MAX_EPISODE_DRIFT;
};

const identities = createMemo(({ anilistId }) => (anilistId ? DAY_MS : MISS_TTL_MS));
const matches = createMemo((match) => (match ? DAY_MS : MISS_TTL_MS));

const knownAnilistId = ({ provider, id }) => {
  if (ANILIST_ID_PROVIDERS.has(provider)) return Number(id) || null;
  return provider === 'animex' ? Number(/-(\d+)$/.exec(id)?.[1]) || null : null;
};

// "one-piece-1" -> "one piece", for when the provider of an id is down.
const titleFromSlug = ({ provider, id }) => {
  if (provider === 'anikage' || provider === 'nexus') return null; // random codes
  const slug = provider === 'xanime' ? id.replace(/^\d+-/, '') : id;
  const suffix = { hianime: /-\d+$/, anipm: /-\d+$/, anikoto: /-\w{5}$/, anv: /-\w{5}$/, reanime: /-\w{6}$/ }[provider];
  return (suffix ? slug.replace(suffix, '') : slug).replace(/-/g, ' ');
};

// A slug has no punctuation, which many searches need. So one provider that finds it gives the real names and ids.
const identifyByTitle = (api, title, exclude) =>
  firstOf(
    ['anikoto', 'reanime', 'hianime'].filter((p) => p !== exclude).map((provider) => async () => {
      const result = await search(api, provider, { title });
      if (!result) throw notFound(`${provider} does not have "${title}"`);
      const ids = await api.get(provider, `/anime/${encodeURIComponent(result.id)}/ids`);
      return { ...result, anilistId: ids.anilistId ?? null, malId: ids.malId ?? null };
    }),
    { delay: 3000 },
  );

// What is known about a title: { title, jname, type, episodes, anilistId, malId }.
export const getIdentity = (api, anime) =>
  identities(anime.key, async () => {
    if (!anime.provider) return fetchTitle(anime.anilistId);
    const path = `/anime/${encodeURIComponent(anime.id)}`;
    const [details, ids] = await Promise.allSettled([
      api.get(anime.provider, path),
      api.get(anime.provider, `${path}/ids`),
    ]);
    const anilistId = ids.value?.anilistId ?? knownAnilistId(anime);
    const malId = ids.value?.malId ?? null;
    if (details.value?.title) {
      const { title, jname, type, episodes } = details.value;
      return { title, jname, type, episodes, anilistId, malId };
    }
    if (details.value || details.reason.status === 404) {
      throw Object.assign(notFound(`Unknown anime "${anime.key}"`), { fatal: true });
    }
    if (anilistId) return fetchTitle(anilistId);
    const title = titleFromSlug(anime);
    if (!title) throw details.reason;
    return identifyByTitle(api, title, anime.provider).catch(() => ({ title, anilistId, malId }));
  });

const search = async (api, provider, target) => {
  let first = null;
  for (const q of new Set([target.title, target.jname].filter(Boolean))) {
    const { results = [] } = await api.get(provider, `/search?q=${encodeURIComponent(q)}`);
    first ??= results[0];
    for (const { result, sure } of pickCandidates(target, results)) {
      if (sure) return result;
      const ids = await api.get(provider, `/anime/${encodeURIComponent(result.id)}/ids`).catch(() => null);
      if (isSameTitle(target, result, ids)) return result;
    }
  }
  // The site may use another name for it, so let its ids decide.
  if (!first || !target.anilistId) return null;
  const ids = await api.get(provider, `/anime/${encodeURIComponent(first.id)}/ids`).catch(() => null);
  return ids?.anilistId === target.anilistId ? first : null;
};

// { id, dub } of the anime on `provider`, or null. `dub` is the number of dubbed episodes, null when unknown.
export const findMatch = async (api, anime, provider) => {
  if (provider === anime.provider) return { id: anime.id, dub: null };
  const target = await getIdentity(api, anime);
  return matches(`${provider}:${target.anilistId || anime.key}`, async () => {
    const result =
      target.anilistId && ANILIST_ID_PROVIDERS.has(provider)
        ? await api.get(provider, `/anime/${target.anilistId}`).catch((err) => {
            if (err.status === 404) return null;
            throw err;
          })
        : await search(api, provider, target);
    return result && { id: String(result.id), dub: result.episodes?.dub ?? null };
  });
};

export const requireMatch = async (api, anime, provider) => {
  const match = await findMatch(api, anime, provider);
  if (!match) throw notFound(`${provider} does not have this anime`);
  return match;
};
