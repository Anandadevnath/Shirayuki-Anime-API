import { load } from '../../utils/scrapper-deps.js';
import { HIANIME_BASE_URL, pageGet } from './_shared.js';
import { extractFlwItems, extractPagination } from './cards.js';

// Results always live in the #main-content film grid.
const listResults = ($) =>
  $('.film_list-wrap .flw-item').length
    ? extractFlwItems($, '.film_list-wrap .flw-item')
    : extractFlwItems($, '#main-content .flw-item');

// Generic listing fetch: path is the relative page URL (e.g. /search, /az-list, /most-popular).
const fetchListing = async ({ path, queryPage }) => {
  const url = `${HIANIME_BASE_URL}${path}`;
  const html = await pageGet(url);
  const $ = load(html);
  const results = listResults($);
  const heading = $('#main-content .cat-heading').first().text().trim() || null;
  const pagination = extractPagination($, queryPage);
  // Pages past the end have no page links, so only page 1 tells the real total.
  if (!results.length && queryPage > 1) {
    const first = load(await pageGet(url.replace(/page=\d+$/, 'page=1')));
    pagination.totalPages = extractPagination(first).totalPages;
  }
  return { source: url, heading, results, pagination };
};

export const getHianimeSearch = async ({ q, page } = {}) => {
  const keyword = String(q || '').trim();
  if (!keyword) {
    const err = new Error('q query parameter is required');
    err.status = 400;
    throw err;
  }
  const queryPage = Math.max(1, Number(page) || 1);
  const params = new URLSearchParams({ keyword, page: String(queryPage) });
  return fetchListing({ path: `/search?${params.toString()}`, queryPage });
};

// Rankings hianime.at has no page for, built from its own listing filters
// (score=8 means 7.5 to 8.49).
const RANKINGS = new Map([
  ['top-rated', { path: '/most-popular?score=9' }],
  ['overrated', { path: '/most-popular?score=6' }],
  // skipPages leaves out the well-known titles at the top of the band.
  ['underrated', { path: '/most-popular?score=8&type=tv', skipPages: 19 }],
  ['worst-rated', { path: '/most-popular?score=5&type=tv' }],
  ['classics', { path: '/most-popular?score=8&type=tv&ey=2005' }],
  ['most-watched', { path: '/filter?sort=most_viewed' }],
]);

// Curated lists under a top-level path (/az-list, /tv, /movie, /most-popular,
// /top-airing, /upcoming). Mirrors the az-list listing surface.
export const getHianimeBrowse = async ({ category, page } = {}) => {
  const clean = String(category || '').trim().replace(/^\/+|\/+$/g, '');
  if (!clean) {
    const err = new Error('category path parameter is required (e.g. az-list, most-popular, tv)');
    err.status = 400;
    throw err;
  }
  const queryPage = Math.max(1, Number(page) || 1);
  const ranking = RANKINGS.get(clean);
  if (!ranking) return fetchListing({ path: `/${clean}?page=${queryPage}`, queryPage });

  const { path, skipPages = 0 } = ranking;
  const upstreamPage = queryPage + skipPages;
  const listing = await fetchListing({ path: `${path}&page=${upstreamPage}`, queryPage: upstreamPage });
  listing.pagination.currentPage -= skipPages;
  listing.pagination.totalPages = Math.max(1, listing.pagination.totalPages - skipPages);
  return listing;
};

export const getHianimeGenre = async ({ genre, page } = {}) => {
  const clean = String(genre || '').trim().replace(/^\/+|\/+$/g, '');
  if (!clean) {
    const err = new Error('genre path parameter is required');
    err.status = 400;
    throw err;
  }
  const queryPage = Math.max(1, Number(page) || 1);
  // hianime.at namespaces genres at /genres/{genre} (hianime.dk used /genre/).
  return fetchListing({ path: `/genres/${clean}?page=${queryPage}`, queryPage });
};
