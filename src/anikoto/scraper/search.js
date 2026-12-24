import { load } from '../../utils/scrapper-deps.js';
import { ANIKOTO_BASE_URL, buildWatchUrl, pageGet } from '../_shared.js';
import { parseGridCard } from './home.js';

// Bootstrap-style pagination (.pagination). Current page is marked .active,
// Next/Last links carry rel="next"/rel="last" (or title="Next"/"Last").
const parsePagination = ($, fallbackPage = 1) => {
  const pag = $('.pre-pagination .pagination, .pagination').first();
  const items = pag.find('.page-item');
  if (!items.length) {
    return { currentPage: fallbackPage, hasNextPage: false, totalPages: 1 };
  }

  const currentPage = Number(pag.find('.page-item.active').first().text().trim()) || fallbackPage;
  const hasNextPage =
    pag.find('a[rel="next"]').length > 0 ||
    pag.find('a[title="Next" i]').length > 0;

  let totalPages = 0;
  pag.find('.page-item').each((_, el) => {
    const n = Number($(el).text().trim());
    if (Number.isFinite(n) && n > totalPages) totalPages = n;
  });
  const lastHref =
    pag.find('a[rel="last"]').attr('href') ||
    pag.find('a[title="Last" i]').attr('href');
  if (lastHref) {
    const m = lastHref.match(/page=(\d+)/i);
    if (m) totalPages = Math.max(totalPages, Number(m[1]));
  }
  if (hasNextPage) totalPages = Math.max(totalPages, currentPage + 1);

  return { currentPage, hasNextPage, totalPages };
};

const PAGE_SIZE = 30;
const toPage = (page) => Math.max(1, parseInt(page, 10) || 1);

const loadPage = async (path, page) => {
  // Upstream caches "page=1" apart from the plain URL, and that copy can be older.
  const query = page > 1 ? `${path.includes('?') ? '&' : '?'}page=${page}` : '';
  const url = `${ANIKOTO_BASE_URL}${path}${query}`;
  return { url, $: load(await pageGet(url, `${ANIKOTO_BASE_URL}/`)) };
};

// One upstream listing page (/filter, /az-list, /most-viewed, ...).
const fetchListing = async (path, page = 1) => {
  const { url, $ } = await loadPage(path, page);
  return {
    source: url,
    results: $('.ani.items .item').map(parseGridCard($)).get(),
    pagination: parsePagination($, page),
  };
};

export const getAnikotoSearch = async ({ q, page } = {}) => {
  const keyword = String(q || '').trim();
  if (!keyword) {
    const err = new Error('q query parameter is required');
    err.status = 400;
    throw err;
  }

  const listing = await fetchListing(`/filter?${new URLSearchParams({ keyword })}`, toPage(page));
  // The frontend takes the anikoto id from `url` here, not from `id`.
  const results = listing.results.map((card) => ({ ...card, url: card.id && buildWatchUrl(card.id) }));
  return { ...listing, results };
};

// No dedicated autocomplete endpoint (404) — reuse the filter page top results.
export const getAnikotoSearchSuggestion = async ({ q } = {}) => {
  const keyword = String(q || '').trim();
  if (!keyword) {
    const err = new Error('q query parameter is required');
    err.status = 400;
    throw err;
  }

  const { results } = await fetchListing(`/filter?${new URLSearchParams({ keyword })}`);
  return { suggestions: results.slice(0, 10) };
};

// Cards of one listing page with the score each one shows (0 = unscored).
const fetchScored = async (path, page) => {
  const { $ } = await loadPage(path, page);
  const entries = $('.ani.items .item')
    .map((i, el) => ({
      card: parseGridCard($)(i, el),
      score: Number($(el).find('.m-item.rated span').first().text()) || 0,
    }))
    .get();
  // These pages always have titles, so one without any is a bad answer that must not be kept.
  if (!entries.length) throw new Error(`anikoto returned no titles for ${path}, page ${page}`);
  return { entries, totalPages: parsePagination($, page).totalPages };
};

const readPages = async (path, first, last) => {
  const found = new Map();
  for (let page = first; page <= last; page += 5) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(5, last - page + 1) }, (_, i) => fetchScored(path, page + i)),
    );
    // The view order can shift while reading, so a title may show up twice.
    for (const entry of batch.flatMap(({ entries }) => entries)) found.set(entry.card.id, entry);
  }
  return [...found.values()];
};

const MOST_VIEWED = '/filter?sort=most-viewed';
const TV_BY_SCORE = '/filter?sort=score&term_type[]=TV';
const UP_TO_2005 = Array.from({ length: 46 }, (_, i) => `year[]=${1960 + i}`).join('&');

const topViewed = () => readPages(MOST_VIEWED, 1, 20);

// Starts below the 1,200 most viewed series.
const lessViewedTv = () => readPages(`${MOST_VIEWED}&term_type[]=TV`, 41, 50);

// Unscored titles come last in the score sort, so find the last page that still
// shows a score and read the pages up to it.
const lowestScoredTv = async () => {
  let lo = 1;
  let hi = (await fetchScored(TV_BY_SCORE, 1)).totalPages;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const { entries } = await fetchScored(TV_BY_SCORE, mid);
    if (entries.some(({ score }) => score > 0)) lo = mid;
    else hi = mid - 1;
  }
  return (await readPages(TV_BY_SCORE, Math.max(1, lo - 4), lo)).reverse();
};

// Rankings anikoto has no page for. Upstream sorts by views or score but cannot
// filter by score, so most of them are cut from `read` by the score on each card.
const RANKINGS = new Map([
  ['top-rated', { read: topViewed, min: 8.5, max: Infinity }],
  ['overrated', { read: topViewed, min: 5.5, max: 6.5 }],
  ['underrated', { read: lessViewedTv, min: 7.5, max: 8.5 }],
  ['worst-rated', { read: lowestScoredTv, min: 0.01, max: 5.5 }],
  ['classics', { path: `${TV_BY_SCORE}&${UP_TO_2005}` }],
  ['most-watched', { path: MOST_VIEWED }],
]);

const RANKING_TTL_MS = 6 * 60 * 60 * 1000;
const rankingLists = new Map();
let lastRead = Promise.resolve();

// Upstream answers 429 after about 60 quick requests, so these reads run one at
// a time and their result is kept for hours. A failed read is not kept.
const readOnce = (read) => {
  const cached = rankingLists.get(read);
  if (cached && Date.now() < cached.expiresAt) return cached.list;
  const list = lastRead.then(read);
  lastRead = list.catch(() => rankingLists.delete(read));
  rankingLists.set(read, { list, expiresAt: Date.now() + RANKING_TTL_MS });
  return list;
};

// A ranking, or any upstream listing path (az-list, most-viewed, type/tv, ...).
export const getAnikotoBrowse = async ({ category, page } = {}) => {
  const clean = String(category || '').trim().replace(/^\/+|\/+$/g, '');
  if (!clean) {
    const err = new Error('category path parameter is required (e.g. az-list, top-rated)');
    err.status = 400;
    throw err;
  }

  const queryPage = toPage(page);
  const { path = `/${clean}`, read, min, max } = RANKINGS.get(clean) || {};
  if (!read) return fetchListing(path, queryPage);

  const cards = (await readOnce(read))
    .filter(({ score }) => score >= min && score < max)
    .map(({ card }) => card);
  const totalPages = Math.max(1, Math.ceil(cards.length / PAGE_SIZE));
  return {
    results: cards.slice((queryPage - 1) * PAGE_SIZE, queryPage * PAGE_SIZE),
    pagination: { currentPage: queryPage, hasNextPage: queryPage < totalPages, totalPages },
  };
};