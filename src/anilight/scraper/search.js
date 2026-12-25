import { apiGet, mapMedia } from '../_shared.js';
import { genreName, notFound, toCard, toPage } from '../../utils/anime-shape.js';
import { createScoreRankings } from '../../utils/rankings.js';
import { GENRES } from '../../anikage/scraper/search.js';

const PER_PAGE = 24; // same as the site's own browse page
const MAX_PER_PAGE = 50; // upstream cuts a higher value down to this

// Upstream honors sort (POPULARITY_DESC, SCORE_DESC, TITLE_ROMAJI), format, status, season,
// seasonYear, genres and search. Any other sort silently becomes POPULARITY_DESC.
// `hideAdult` is what the site sends.
export const browse = async ({ page, perPage = PER_PAGE, ...filters } = {}) => {
  const currentPage = toPage(page);
  const { media, pageInfo } = await apiGet('/filter', {
    sort: 'POPULARITY_DESC',
    hideAdult: true,
    ...filters,
    page: currentPage,
    perPage,
  });
  return {
    items: (media || []).map(mapMedia),
    pagination: {
      currentPage,
      hasNextPage: Boolean(pageInfo?.hasNextPage),
      totalPages: Math.max(1, pageInfo?.lastPage || 1),
    },
  };
};

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

export const getAnilightSearch = async ({ q, page }) => {
  const { items, pagination } = await browse({ search: q, page });
  // The frontend also matches on `episodes` with the total.
  return { results: items.map((item) => ({ ...toCard(item), episodes: item.episodes })), pagination };
};

export const getAnilightSearchSuggestion = async ({ q }) => ({
  suggestions: (await browse({ search: q, perPage: 10 })).items.map(toCard),
});

export const getAnilightGenre = ({ genre, page }) => listing({ page, genres: genreName(genre, GENRES) });

const CATEGORIES = new Map([
  ['az-list', { sort: 'TITLE_ROMAJI' }],
  ['most-popular', {}],
  ['top-airing', { status: 'RELEASING' }],
  ['upcoming', { status: 'NOT_YET_RELEASED' }],
  ['tv', { format: 'TV' }],
  ['movie', { format: 'MOVIE' }],
  ['ova', { format: 'OVA' }],
  ['ona', { format: 'ONA' }],
  ['special', { format: 'SPECIAL' }],
]);

const rankings = createScoreRankings({
  popular: (page) => browse({ page, perPage: MAX_PER_PAGE }),
  popularTv: (page) => browse({ page, perPage: MAX_PER_PAGE, format: 'TV' }),
  tvByScore: (page) => browse({ page, perPage: MAX_PER_PAGE, format: 'TV', sort: 'SCORE_DESC' }),
  toCard,
});

export const getAnilightBrowse = async ({ category, page }) => {
  const ranked = await rankings.read(category, toPage(page));
  if (ranked) return ranked;
  const filters = CATEGORIES.get(category);
  if (!filters) {
    throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys(), ...rankings.names].join(', ')}`);
  }
  return listing({ page, ...filters });
};
