import { pageGet, parseCard } from '../_shared.js';
import { badRequest, notFound, toCard, toPage } from '../../utils/anime-shape.js';

const totalPagesOf = ($) =>
  Math.max(1, ...$('.pagination .page-numbers, .pagination a').map((_, el) => Number($(el).text().trim()) || 0).get());

// One upstream listing page (48 cards). `path` ends in a slash and `query` is optional.
export const fetchListing = async (path, page, query = '') => {
  const currentPage = toPage(page);
  const urlOf = (n) => `${path}${n > 1 ? `page/${n}/` : ''}${query && `?${query}`}`;
  try {
    const $ = await pageGet(urlOf(currentPage));
    const totalPages = Math.max(currentPage, totalPagesOf($));
    return {
      items: $('.listupd article.bs').get().map((el) => parseCard($, el)).filter(({ id }) => id),
      pagination: { currentPage, hasNextPage: currentPage < totalPages, totalPages },
    };
  } catch (error) {
    if (error.status !== 404 || currentPage === 1) throw error;
    // Upstream answers 404 past the end. Page 1 gives the real total, or its own 404.
    const totalPages = totalPagesOf(await pageGet(urlOf(1)));
    return { items: [], pagination: { currentPage, hasNextPage: false, totalPages } };
  }
};

const listing = async (...args) => {
  const { items, pagination } = await fetchListing(...args);
  return { results: items.map(toCard), pagination };
};

const search = (q, page) => fetchListing('/', page, `s=${encodeURIComponent(q)}`);

export const getAnimotvslashSearch = async ({ q, page }) => {
  const { items, pagination } = await search(q, page);
  // The frontend also matches on `episodes` with the total.
  return { results: items.map((item) => ({ ...toCard(item), episodes: item.episodes })), pagination };
};

export const getAnimotvslashSearchSuggestion = async ({ q }) => ({
  suggestions: (await search(q)).items.slice(0, 10).map(toCard),
});

export const getAnimotvslashGenre = ({ genre, page }) => {
  const slug = String(genre || '').trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(slug)) throw badRequest('genre must be a slug like "slice-of-life"');
  return listing(`/genres/${slug}/`, page);
};

// Upstream's own rating sort puts titles with few votes first, so there are no score rankings.
const CATEGORIES = new Map([
  ['az-list', 'order=title'],
  ['most-popular', 'order=popular'],
  ['recently-updated', 'order=update'],
  ['recently-added', 'order=latest'],
  ['top-airing', 'status=ongoing&order=popular'],
  ['upcoming', 'status=upcoming&order=popular'],
  ['tv', 'type=tv&order=popular'],
  ['movie', 'type=movie&order=popular'],
  ['ova', 'type=ova&order=popular'],
  ['ona', 'type=ona&order=popular'],
  ['special', 'type=special&order=popular'],
]);

export const getAnimotvslashBrowse = async ({ category, page }) => {
  const query = CATEGORIES.get(category);
  if (!query) throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys()].join(', ')}`);
  return listing('/anime/', page, query);
};
