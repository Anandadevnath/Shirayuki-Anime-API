import { mapMedia, sharedGet } from '../_shared.js';
import { GENRES } from '../../anikage/scraper/search.js';
import { badRequest, genreName, notFound, toCard, toPage } from '../../utils/anime-shape.js';
import { createReadOnce, rankingPage } from '../../utils/rankings.js';

const CURSOR_TTL_MS = 45 * 60 * 1000; // upstream still took a cursor after 53 minutes
// shortcut: a request walks at most 100 pages past the known ones (about 35 seconds), raise it if
// clients jump further ahead.
const MAX_WALK = 100;

// Upstream pages by cursor only, so remember the cursor of each page of a list.
const cursorLists = new Map(); // query -> [cursor of page 1, page 2, ...]

const cursorsOf = (query) => {
  if (!cursorLists.has(query)) {
    cursorLists.set(query, [null]);
    setTimeout(() => cursorLists.delete(query), CURSOR_TTL_MS).unref();
  }
  return cursorLists.get(query);
};

// Upstream refuses (400) every parameter, value and limit that its own site does not
// use. Lists take `limit=15`, and the filters below work with it.
export const browse = async ({ page, ...filters } = {}) => {
  const currentPage = toPage(page);
  const query = new URLSearchParams({ limit: 15, ...filters, is_adult: false }).toString();
  const cursors = cursorsOf(query);
  if (currentPage > cursors.length + MAX_WALK) {
    throw badRequest(`page is too far ahead, use at most ${cursors.length + MAX_WALK}`);
  }
  const read = async (number) => {
    const cursor = cursors[number - 1];
    const data = await sharedGet(`/anime?${query}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    if (data.has_more && data.next_cursor) cursors[number] = data.next_cursor;
    return data;
  };
  for (let number = cursors.length; number < currentPage; number++) {
    await read(number);
    if (!cursors[number]) return { items: [], pagination: { currentPage, hasNextPage: false } };
  }
  const data = await read(currentPage);
  // Upstream gives no total, so there is no `totalPages`.
  return { items: data.data.map(mapMedia), pagination: { currentPage, hasNextPage: Boolean(data.has_more) } };
};

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

export const getMiruroSearch = ({ q, page }) => listing({ q, page });

export const getMiruroSearchSuggestion = async ({ q }) => ({
  suggestions: (await browse({ q })).items.slice(0, 10).map(toCard),
});

const POPULAR = { sort: '-popularity' };

export const getMiruroGenre = async ({ genre, page }) =>
  listing({ page, genre_all: genreName(genre, GENRES), ...POPULAR });

const years = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i).join(',');

// Scores are AniList's average, out of 100.
const CATEGORIES = new Map([
  ['az-list', { sort: 'title' }],
  ['most-popular', POPULAR],
  ['top-airing', { ...POPULAR, status: 'RELEASING' }],
  ['upcoming', { ...POPULAR, status: 'NOT_YET_RELEASED' }],
  ['tv', { ...POPULAR, format: 'TV' }],
  ['movie', { ...POPULAR, format: 'MOVIE' }],
  ['ova', { ...POPULAR, format: 'OVA' }],
  ['ona', { ...POPULAR, format: 'ONA' }],
  ['special', { ...POPULAR, format: 'SPECIAL' }],
  ['top-rated', { ...POPULAR, score_gte: 85 }],
  ['overrated', { ...POPULAR, score_gte: 55, score_lte: 64 }],
  ['worst-rated', { sort: 'score', format: 'TV', score_gte: 1, score_lte: 54 }],
  // Upstream has no year range, only a list of years.
  ['classics', { ...POPULAR, format: 'TV', score_gte: 75, season_year_in: years(1960, 2005) }],
]);

// TV series scored 75 to 84, without the 300 best-known ones. Pages only come one
// after the other, so this is 40 requests in a row.
const lesserKnownGoodTv = async () => {
  const entries = new Map();
  for (let page = 1; page <= 40; page++) {
    const { items, pagination } = await browse({ ...POPULAR, page, format: 'TV', score_gte: 75, score_lte: 84 });
    if (page > 20) for (const item of items) entries.set(item.id, { card: toCard(item) });
    if (!pagination.hasNextPage) break;
  }
  return [...entries.values()];
};

const readOnce = createReadOnce();

export const getMiruroBrowse = async ({ category, page }) => {
  if (category === 'underrated') return rankingPage(await readOnce(lesserKnownGoodTv), toPage(page));
  const filters = CATEGORIES.get(category);
  if (!filters) {
    throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys(), 'underrated'].join(', ')}`);
  }
  return listing({ page, ...filters });
};
