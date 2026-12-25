import { absolute, episodeCounts, pageGet, titleId } from '../_shared.js';
import { notFound, toCard, toPage } from '../../utils/anime-shape.js';

const TYPES = new Set(['TV', 'Movie', 'OVA', 'ONA', 'Special', 'Music']);

const parseCard = ($, el) => {
  const $link = $(el);
  // The smallest box around the title that also holds the cover.
  const $card = $link.parents().filter((_, box) => $(box).find('img').length > 0).first();
  const type = $card.find('span').map((_, span) => $(span).text().trim()).get().find((text) => TYPES.has(text));
  return {
    id: titleId($link.attr('href')),
    title: $link.text().trim() || null,
    jname: null,
    poster: absolute($card.find('img').first().attr('src')),
    type: type || null,
    episodes: episodeCounts($card),
  };
};

// The site's search page, 24 per page. Upstream honors sortby (field_score,
// which is its default and lists popular titles first, field_create and field_name), status, type,
// genres, year and word. Its own field_popularity and field_update give the order of an unknown name.
export const browse = async ({ page, ...filters } = {}) => {
  const currentPage = toPage(page);
  const query = (n) => `/search?${new URLSearchParams({ ...filters, page: String(n) })}`;
  const $ = await pageGet(query(currentPage));
  const total = Number($('body').text().match(/([\d,]+)\s*titles/)?.[1].replace(/,/g, '')) || 0;
  const totalPages = Math.max(1, Math.ceil(total / 24));
  return {
    items: $('h3 a[href^="/title/"]').get().map((el) => parseCard($, el)).filter(({ id }) => id),
    pagination: { currentPage, hasNextPage: currentPage < totalPages, totalPages },
  };
};

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

export const getXanimeSearch = ({ q, page }) => listing({ word: q, page });

export const getXanimeSearchSuggestion = async ({ q }) => ({
  suggestions: (await browse({ word: q })).items.slice(0, 10).map(toCard),
});

export const getXanimeGenre = async ({ genre, page }) => {
  // Upstream writes "slice_of_life" and answers an unknown genre with an empty list.
  const genres = String(genre || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const data = await listing({ genres, sortby: 'field_score', page });
  if (!data.results.length && data.pagination.totalPages === 1 && toPage(page) === 1) {
    throw notFound(`Unknown genre "${genre}"`);
  }
  return data;
};

// Cards have no score, so there are no score rankings.
const CATEGORIES = new Map([
  ['az-list', { sortby: 'field_name' }],
  ['most-popular', { sortby: 'field_score' }],
  ['recently-added', { sortby: 'field_create' }],
  ['top-airing', { status: 'currently_airing', sortby: 'field_score' }],
  ['tv', { type: 'TV', sortby: 'field_score' }],
  ['movie', { type: 'Movie', sortby: 'field_score' }],
  ['ova', { type: 'OVA', sortby: 'field_score' }],
  ['ona', { type: 'ONA', sortby: 'field_score' }],
  ['special', { type: 'Special', sortby: 'field_score' }],
]);

export const getXanimeBrowse = async ({ category, page }) => {
  const filters = CATEGORIES.get(category);
  if (!filters) throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys()].join(', ')}`);
  return listing({ page, ...filters });
};
