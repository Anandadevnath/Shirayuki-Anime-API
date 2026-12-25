import { apiGet, mapAnimeCard } from '../_shared.js';
import { badRequest, notFound, toCard, toPage } from '../../utils/anime-shape.js';
import { createReadOnce, rankingPage, readPages } from '../../utils/rankings.js';

// Filter params the reanime search API honors. It ignores `sort`, `type`,
// `max_score` and year ranges, and always lists the most popular titles first.
const FILTER_KEYS = ['format', 'season', 'status', 'year', 'genre', 'min_score'];
const MAX_PER_PAGE = 100;

const pickFilters = (source = {}) =>
  Object.fromEntries(
    FILTER_KEYS.map((key) => [key, String(source[key] ?? '').trim()]).filter(([, value]) => value),
  );

// One search page as full cards. Without `q` upstream matches the whole catalog.
export const searchCards = async ({ q, page, perPage = 30, filters } = {}) => {
  const currentPage = toPage(page);
  const limit = Math.min(MAX_PER_PAGE, toPage(perPage));
  const data = await apiGet('/search', {
    q: String(q || '').trim(),
    limit,
    offset: (currentPage - 1) * limit,
    ...pickFilters(filters),
  });
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    cards: (data?.results || []).map(mapAnimeCard),
    pagination: { currentPage, hasNextPage: currentPage < totalPages, totalPages },
  };
};

const listing = async (options) => {
  const { cards, pagination } = await searchCards(options);
  return { results: cards.map(toCard), pagination };
};

export const getReanimeSearch = async (options = {}) => {
  const { cards, pagination } = await searchCards({ perPage: 20, ...options });
  // The frontend also matches on `aliases` and on `episodes` with the total.
  return {
    results: cards.map((card) => ({ ...toCard(card), aliases: card.aliases, episodes: card.episodes })),
    pagination,
  };
};

export const getReanimeSearchSuggestion = async ({ q } = {}) => {
  if (!String(q || '').trim()) throw badRequest('q query parameter is required');
  const { cards } = await searchCards({ q, perPage: 10 });
  return { suggestions: cards.map(toCard) };
};

export const getReanimeGenre = async ({ genre, page } = {}) => {
  const name = String(genre || '').trim();
  if (!name) throw badRequest('genre path parameter is required');
  const result = await listing({ page, filters: { genre: name } });
  if (!result.results.length && result.pagination.currentPage === 1) throw notFound(`Unknown genre "${name}"`);
  return result;
};

const readScored = (filters, pages) =>
  readPages(
    async (page) => {
      const { cards } = await searchCards({ page, perPage: MAX_PER_PAGE, filters });
      return cards.map((card) => ({ card: toCard(card), score: card.score ?? 0, year: card.year }));
    },
    1,
    pages,
  );

const popular = () => readScored({}, 6);
const popularTv = () => readScored({ format: 'TV' }, 20);
// About 900 series today.
const goodTv = () => readScored({ format: 'TV', min_score: 75 }, 12);

const CATEGORIES = new Map([
  ['most-popular', {}],
  ['top-airing', { status: 'RELEASING' }],
  ['upcoming', { status: 'NOT_YET_RELEASED' }],
  ['tv', { format: 'TV' }],
  ['movie', { format: 'MOVIE' }],
  ['ova', { format: 'OVA' }],
  ['ona', { format: 'ONA' }],
  ['special', { format: 'SPECIAL' }],
  ['top-rated', { min_score: 85 }],
  ['most-watched', {}],
]);

// Upstream has no upper score limit, so these are cut by the score on each card
// (AniList's average, out of 100). All are most popular first.
const RANKINGS = new Map([
  ['overrated', { read: popular, keep: ({ score }) => score >= 55 && score < 65 }],
  // Leaves out the 400 best-known series of the band.
  ['underrated', { read: goodTv, keep: ({ score }, i) => i >= 400 && score < 85 }],
  ['worst-rated', { read: popularTv, keep: ({ score }) => score > 0 && score < 55 }],
  ['classics', { read: goodTv, keep: ({ year }) => year && year <= 2005 }],
]);

const readOnce = createReadOnce();

export const getReanimeBrowse = async ({ category, page } = {}) => {
  const ranking = RANKINGS.get(category);
  if (ranking) return rankingPage((await readOnce(ranking.read)).filter(ranking.keep), toPage(page));
  const filters = CATEGORIES.get(category);
  if (!filters) {
    const known = [...CATEGORIES.keys(), ...RANKINGS.keys()].join(', ');
    throw notFound(`Unknown category "${category}". Use one of: ${known}`);
  }
  return listing({ page, filters });
};
