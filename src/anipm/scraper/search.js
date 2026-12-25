import { apiGet, mapMedia } from '../_shared.js';
import { genreName, notFound, toCard, toPage } from '../../utils/anime-shape.js';
import { createScoreRankings } from '../../utils/rankings.js';
import { GENRES } from '../../anikage/scraper/search.js';

// 30 cards per page, like the site. Upstream honors sort (trending, score, title, newest),
// format, status, genre and year. `/catalog` takes the same but refuses pages past 50.
export const browse = async ({ page, ...filters } = {}) => {
  const currentPage = toPage(page);
  const { items, lastPage } = await apiGet('/browse', { sort: 'trending', ...filters, page: currentPage });
  const totalPages = Math.max(1, lastPage || 1);
  return {
    items: (items || []).map(mapMedia),
    pagination: { currentPage, hasNextPage: currentPage < totalPages, totalPages },
  };
};

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

const search = async (q) => ((await apiGet('/search', { q })).items || []).map(mapMedia);

// Upstream gives every match at once and ignores `page`.
export const getAnipmSearch = async ({ q, page }) => ({
  // The frontend also matches on `episodes` with the total.
  results: page > 1 ? [] : (await search(q)).map((item) => ({ ...toCard(item), episodes: item.episodes })),
  pagination: { currentPage: toPage(page), hasNextPage: false, totalPages: 1 },
});

export const getAnipmSearchSuggestion = async ({ q }) => ({
  suggestions: (await search(q)).slice(0, 10).map(toCard),
});

export const getAnipmGenre = ({ genre, page }) => listing({ page, genre: genreName(genre, GENRES) });

const CATEGORIES = new Map([
  ['az-list', { sort: 'title' }],
  ['most-popular', {}],
  ['recently-added', { sort: 'newest' }],
  ['top-airing', { status: 'RELEASING' }],
  ['tv', { format: 'TV' }],
  ['movie', { format: 'MOVIE' }],
  ['ova', { format: 'OVA' }],
  ['ona', { format: 'ONA' }],
  ['special', { format: 'SPECIAL' }],
]);

const rankings = createScoreRankings({
  popular: (page) => browse({ page }),
  popularTv: (page) => browse({ page, format: 'TV' }),
  tvByScore: (page) => browse({ page, format: 'TV', sort: 'score' }),
  toCard,
});

export const getAnipmBrowse = async ({ category, page }) => {
  const ranked = await rankings.read(category, toPage(page));
  if (ranked) return ranked;
  const filters = CATEGORIES.get(category);
  if (!filters) {
    throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys(), ...rankings.names].join(', ')}`);
  }
  return listing({ page, ...filters });
};
