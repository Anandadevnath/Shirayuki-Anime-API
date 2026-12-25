import { LIST_ORDER, byHealth, emptyResult, firstOf, isOutage, stampIds, toEpisodeId } from '../_shared.js';
import { getCatalogPage, useCatalogIds } from './catalog.js';
import { requireMatch } from './match.js';
import { VOTERS, vote } from './votes.js';
import { notFound, toCard } from '../../utils/anime-shape.js';

const read = async (api, provider, path, ms) => ({
  provider,
  data: useCatalogIds(stampIds(provider, await api.get(provider, path, ms))),
});

// `listKey` names the array that must not be empty for an answer to count.
const readFull = async (api, provider, path, listKey) => {
  const result = await read(api, provider, path);
  if (listKey && !result.data?.[listKey]?.length) throw emptyResult(result);
  return result;
};

const answer = ({ provider, data }) => ({ ...data, provider });

// ---- lists -------------------------------------------------------------------

const firstPage = (api, path, listKey, { order = LIST_ORDER } = {}) =>
  firstOf(byHealth(order).map((p) => () => readFull(api, p, path, listKey)), {
    onProvisional: api.onProvisional,
  });

// Later pages come from the provider that gave page 1, or titles would repeat and go missing.
const paged = async (api, path, page, order = LIST_ORDER) => {
  const pathOf = (n) => `${path}${path.includes('?') ? '&' : '?'}page=${n}`;
  const first = await firstPage(api, pathOf(1), 'results', { order });
  if (page === 1) return answer(first);
  try {
    return answer(await read(api, first.provider, pathOf(page)));
  } catch (err) {
    if (!isOutage(err)) throw err;
    return answer(await firstPage(api, pathOf(page), 'results', { order: order.filter((p) => p !== first.provider) }));
  }
};

export const getHybridSearch = (api, { q, page }) => paged(api, `/search?q=${encodeURIComponent(q)}`, page);

// hianime lists finished shows as airing and old OVAs as upcoming. These providers rank both by AniList's popularity.
const POPULARITY_ORDER = ['anikage', 'reanime', 'anilight', 'miruro', 'animex'];
const POPULARITY_LISTS = { 'top-airing': 'top-airing', 'top-upcoming': 'upcoming', upcoming: 'upcoming' };

export const getHybridBrowse = async (api, { category, page }) => {
  const fromCatalog = getCatalogPage(category, page);
  if (fromCatalog) return fromCatalog;
  if (Object.hasOwn(POPULARITY_LISTS, category)) {
    try {
      return await paged(api, `/browse/${POPULARITY_LISTS[category]}`, page, POPULARITY_ORDER);
    } catch (err) {
      if (!isOutage(err)) throw err;
    }
  }
  return paged(api, `/browse/${encodeURIComponent(category)}`, page);
};
export const getHybridGenre = (api, { genre, page }) => paged(api, `/genre/${encodeURIComponent(genre)}`, page);

export const getHybridSearchSuggestion = async (api, { q }) =>
  answer(await firstPage(api, `/search/suggestion?q=${encodeURIComponent(q)}`, 'suggestions'));

// ---- home --------------------------------------------------------------------

// The blocks of hianime's home page, and what other providers call them.
const HOME_BLOCKS = {
  featured: ['Top Airing', 'Most Popular', 'Most Favorite', 'Latest Completed'],
  sections: ['Latest Episode', 'New On HiAnime', 'Top Upcoming'],
  topViewed: ['day', 'week', 'month'],
};
const OTHER_NAMES = { 'New On HiAnime': 'Recently Added' };
const HOME_TIMEOUT_MS = 4000;

const missingBlocks = (home) =>
  Object.entries(HOME_BLOCKS).flatMap(([group, names]) =>
    names.filter((name) => !home[group][name]?.length).map((name) => [group, name]),
  );

const fillHome = (home, data) => {
  for (const [group, name] of missingBlocks(home)) {
    // anikoto has "Recently Added" under `featured`, animex under `sections`.
    const block = data[group]?.[name] ?? data.featured?.[OTHER_NAMES[name]] ?? data.sections?.[OTHER_NAMES[name]];
    if (block?.length) home[group][name] = block;
  }
};

// Blocks that most sites have, so they are voted on: name -> [group, options]. The newest episodes reach the sites at
// different times, so two of them are enough there.
const VOTED_BLOCKS = {
  'Top Airing': ['featured'],
  day: ['topViewed', { max: 10 }],
  week: ['topViewed', { max: 10 }],
  month: ['topViewed', { max: 10 }],
  'Latest Episode': ['sections', { least: 2, max: 24 }],
  'Top Upcoming': ['sections', { max: 15 }],
};
// The sites rank these by their own visitors or at random, so AniList's numbers in the catalog are used.
const CATALOG_BLOCKS = { 'Most Popular': 'most-popular', 'Most Favorite': 'most-favorite' };

export const getHybridHome = async (api) => {
  const { provider, data } = await firstPage(api, '', 'trending');
  const others = VOTERS.filter((p) => p !== provider);
  const extra = await Promise.allSettled(others.map((p) => read(api, p, '', HOME_TIMEOUT_MS)));
  const answers = [{ provider, data }, ...extra.map(({ value }) => value).filter((answer) => answer?.data)];
  const trending = vote(answers, 'trending');
  const home = {
    spotlight: data.spotlight,
    trending: trending.length ? trending : data.trending,
    featured: {},
    topViewed: {},
    sections: {},
    provider,
  };
  for (const [name, [group, options]] of Object.entries(VOTED_BLOCKS)) {
    home[group][name] = vote(answers, name, (page) => page[group]?.[name], options);
  }
  for (const [name, category] of Object.entries(CATALOG_BLOCKS)) {
    home.featured[name] = getCatalogPage(category, 1).results.slice(0, 12).map(toCard);
  }
  for (const answer of answers) fillHome(home, answer.data);
  return home;
};

// ---- one anime ---------------------------------------------------------------

// The id's own provider first, then the same title elsewhere.
const readAnime = (api, anime, suffix = '', listKey = null) => {
  const others = byHealth(LIST_ORDER).filter((p) => p !== anime.provider);
  const order = anime.provider ? [anime.provider, ...others] : others;
  return firstOf(
    order.map((provider) => async () => {
      const { id } = await requireMatch(api, anime, provider);
      return readFull(api, provider, `/anime/${encodeURIComponent(id)}${suffix}`, listKey);
    }),
    // hianime takes up to 8 seconds for seasons and recommendations.
    { delay: listKey ? 9000 : undefined, deadline: 13_500, onProvisional: api.onProvisional },
  );
};

const FILLERS = ['animex', 'anikoto'];
const FILL_TIMEOUT_MS = 4000;
const FILL_KEYS = [
  'jname', 'alias', 'poster', 'description', 'type', 'rating', 'malScore',
  'genres', 'studios', 'premiered', 'aired', 'status', 'duration',
];
const isMissing = (value) => value == null || value === '' || (Array.isArray(value) && !value.length);

export const getHybridDetails = async (api, { anime }) => {
  const { provider, data } = await readAnime(api, anime);
  if (!data.title) throw notFound(`Unknown anime "${anime.key}"`);
  const details = { ...data, id: anime.key, provider };
  const missing = () => FILL_KEYS.filter((key) => isMissing(details[key]));
  const fill = async () => {
    for (const filler of FILLERS) {
      if (filler === provider || !missing().length) continue;
      try {
        const { id } = await requireMatch(api, anime, filler);
        const extra = await api.get(filler, `/anime/${encodeURIComponent(id)}`);
        for (const key of missing()) if (!isMissing(extra[key])) details[key] = extra[key];
      } catch {
        // The answer is still useful without the extra fields.
      }
    }
  };
  let timer;
  await Promise.race([fill(), new Promise((resolve) => { timer = setTimeout(resolve, FILL_TIMEOUT_MS); })]);
  clearTimeout(timer);
  return { ...details };
};

export const getHybridEpisodes = async (api, { anime }) => {
  const { provider, data } = await readAnime(api, anime, '/episodes', 'episodes');
  return {
    ...data,
    id: anime.key,
    episodes: data.episodes.map((item) => ({ ...item, episodeId: toEpisodeId(anime.key, item.episode) })),
    provider,
  };
};

export const getHybridSeasons = async (api, { anime }) => {
  const { provider, data } = await readAnime(api, anime, '/seasons', 'seasons');
  return { ...data, seasons: (data.seasons || []).map((s) => (s.isCurrent ? { ...s, id: anime.key } : s)), provider };
};

export const getHybridCharacters = async (api, { anime, limit }) => ({
  ...answer(await readAnime(api, anime, `/characters${limit ? `?limit=${encodeURIComponent(limit)}` : ''}`, 'characters')),
  id: anime.key,
});

export const getHybridArt = async (api, { anime, charLimit }) => {
  const { provider, data } = await readAnime(api, anime, `/art${charLimit ? `?charLimit=${encodeURIComponent(charLimit)}` : ''}`);
  return { ...data, ...(data.anime && { anime: { ...data.anime, id: anime.key } }), provider };
};

export const getHybridIds = async (api, { anime }) => {
  const { provider, data } = await readAnime(api, anime, '/ids');
  return { ...data, id: anime.key, provider };
};

export const getHybridRecommendations = async (api, { anime }) => ({
  ...answer(await readAnime(api, anime, '/recommendations', 'recommendations')),
  id: anime.key,
});
