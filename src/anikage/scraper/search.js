import { apiGet, mapMedia } from '../_shared.js';
import { genreName, notFound, toCard, toPage } from '../../utils/anime-shape.js';
import { createReadOnce, rankingPage, readPages } from '../../utils/rankings.js';

const PER_PAGE = 24; // same as the site's own browse page
const MAX_PER_PAGE = 100;

// Upstream honors sort, status, format, season, genres, yearMin, yearMax and
// scoreMin. It ignores a maximum score.
export const browse = async ({ page, limit = PER_PAGE, ...filters } = {}) => {
  const currentPage = toPage(page);
  const data = await apiGet('/browse', { sort: 'popularity', ...filters, page: currentPage, limit });
  return {
    items: (data?.data || []).map(mapMedia),
    pagination: {
      currentPage,
      hasNextPage: Boolean(data?.hasNext),
      totalPages: Math.max(1, Math.ceil((data?.total || 0) / limit)),
    },
  };
};

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

// Without a sort, upstream lists the best matches first.
export const getAnikageSearch = ({ q, page }) => listing({ q, page, limit: 20, sort: undefined });

export const getAnikageSearchSuggestion = async ({ q }) => {
  const data = await apiGet('/search', { q, limit: 10 });
  return { suggestions: (data?.data || []).map((item) => toCard(mapMedia(item))) };
};

// The genres in the site's own filter. Upstream gives an empty list for any other name.
export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha', 'Music',
  'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
];

export const getAnikageGenre = async ({ genre, page }) => listing({ page, genres: genreName(genre, GENRES) });

const toEntries = ({ items }) => items.map((item) => ({ card: toCard(item), score: item.score }));
const readScored = (filters, first, last) =>
  readPages(async (page) => toEntries(await browse({ ...filters, page, limit: MAX_PER_PAGE })), first, last);

const popular = () => readScored({}, 1, 6);
// About 900 series today, without the 400 best-known ones.
const lesserKnownGoodTv = () => readScored({ format: 'TV', scoreMin: 75 }, 5, 12);

// The end of the score sort, with `scoreMin` to leave out unscored titles.
const lowestScoredTv = async () => {
  const filters = { format: 'TV', scoreMin: 1, sort: 'score' };
  const { totalPages } = (await browse({ ...filters, limit: MAX_PER_PAGE })).pagination;
  const entries = await readScored(filters, Math.max(1, totalPages - 4), totalPages);
  return entries.sort((a, b) => a.score - b.score);
};

const CATEGORIES = new Map([
  ['az-list', { sort: 'title' }],
  ['most-popular', {}],
  ['top-airing', { status: 'RELEASING' }],
  ['upcoming', { status: 'NOT_YET_RELEASED' }],
  ['tv', { format: 'TV' }],
  ['movie', { format: 'MOVIE' }],
  ['ova', { format: 'OVA' }],
  ['ona', { format: 'ONA' }],
  ['special', { format: 'SPECIAL' }],
  ['top-rated', { scoreMin: 85 }],
  ['classics', { format: 'TV', scoreMin: 75, yearMax: 2005 }],
]);

// Cut by the score on each card (AniList's average, out of 100).
const RANKINGS = new Map([
  ['overrated', { read: popular, keep: ({ score }) => score >= 55 && score < 65 }],
  ['underrated', { read: lesserKnownGoodTv, keep: ({ score }) => score < 85 }],
  ['worst-rated', { read: lowestScoredTv, keep: ({ score }) => score > 0 && score < 55 }],
]);

// Upstream allows 60 requests per minute for the whole server, so keep these reads few.
const readOnce = createReadOnce();

export const getAnikageBrowse = async ({ category, page }) => {
  const ranking = RANKINGS.get(category);
  if (ranking) return rankingPage((await readOnce(ranking.read)).filter(ranking.keep), toPage(page));
  const filters = CATEGORIES.get(category);
  if (!filters) {
    const known = [...CATEGORIES.keys(), ...RANKINGS.keys()].join(', ');
    throw notFound(`Unknown category "${category}". Use one of: ${known}`);
  }
  // Like the site's own browse page. Without it, upstream leaves out about 1,400 adult titles.
  return listing({ page, adult: true, ...filters });
};
