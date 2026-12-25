import { apiGet, mapMedia } from '../_shared.js';
import { genreName, notFound, toCard, toPage } from '../../utils/anime-shape.js';

const toPagination = (currentPage, meta) => {
  const totalPages = Math.max(1, meta?.last_page || 1);
  return { currentPage, hasNextPage: currentPage < totalPages, totalPages };
};

// The site's catalog, 48 per page. Upstream honors sortBy (name or release_date, not score),
// type[], status[], genres[], themes[], demographics[], scoreMin, scoreMax and search.
export const browse = async ({ page, ...filters } = {}) => {
  const currentPage = toPage(page);
  const { data, meta } = await apiGet('/shows', {
    sortBy: 'name asc',
    hasVideos: true,
    includes: ['poster'],
    ...filters,
    page: currentPage,
  });
  return { items: (data || []).map(mapMedia), pagination: toPagination(currentPage, meta) };
};

// The site's popular list. Upstream stops it at 500 titles.
const popular = async ({ page }) => {
  const currentPage = toPage(page);
  const { data, meta } = await apiGet('/discover', {
    sort: 'popular',
    period: 'all',
    perPage: 24,
    includes: ['poster'],
    page: currentPage,
  });
  return { items: (data || []).map(mapMedia), pagination: toPagination(currentPage, meta) };
};

const toListing = ({ items, pagination }) => ({ results: items.map(toCard), pagination });

export const getNexusSearch = async ({ q, page }) => {
  const { items, pagination } = await browse({ search: q, page });
  // The frontend also matches on `episodes` with the total.
  return { results: items.map((item) => ({ ...toCard(item), episodes: item.episodes })), pagination };
};

export const getNexusSearchSuggestion = async ({ q }) => ({
  suggestions: (await browse({ search: q, perPage: 10 })).items.map(toCard),
});

const GENRE_FILTERS = { theme: 'themes', demographic: 'demographics' };

// Themes ("Isekai") and demographics ("Shounen") are lists of their own upstream.
export const getNexusGenre = async ({ genre, page }) => {
  const { data } = await apiGet('/genres');
  const name = genreName(genre, data.map((entry) => entry.name));
  const { id, type } = data.find((entry) => entry.name === name);
  return toListing(await browse({ page, [GENRE_FILTERS[type] || 'genres']: [id] }));
};

// The two rankings come in name order, because upstream does not sort by score.
const CATEGORIES = new Map([
  ['az-list', {}],
  ['recently-added', { sortBy: 'release_date desc' }],
  ['top-airing', { status: ['Currently Airing'] }],
  ['tv', { type: ['TV'] }],
  ['movie', { type: ['Movie'] }],
  ['ova', { type: ['OVA'] }],
  ['ona', { type: ['ONA'] }],
  ['special', { type: ['Special'] }],
  ['top-rated', { scoreMin: 8.5 }],
  ['worst-rated', { type: ['TV'], scoreMin: 1, scoreMax: 5.5 }],
]);

export const getNexusBrowse = async ({ category, page }) => {
  if (category === 'most-popular') return toListing(await popular({ page }));
  const filters = CATEGORIES.get(category);
  if (!filters) {
    throw notFound(`Unknown category "${category}". Use one of: most-popular, ${[...CATEGORIES.keys()].join(', ')}`);
  }
  return toListing(await browse({ page, ...filters }));
};
