import { readFileSync } from 'node:fs';
import { norm, posterAnilistId } from './match.js';

const typeOf = (type) => norm(String(type || '').replace(/\(.*/, '')).replace(/^tv(short|special)$/, (_, kind) => (kind === 'short' ? 'tv' : kind));
const countOf = ({ episodes: e }) => Math.max(e?.total || 0, e?.sub || 0, e?.dub || 0);
// hianime, anikoto and anv use the same cover files.
const posterFile = (poster) => /anipixcdn\.co\/.*\/(\w{32})\.\w+$/.exec(poster || '')?.[1];

// One spelling for "2nd Season" and "Season 2", "Shoujo" and "Shojo", "wo" and "o".
const looseName = (name) =>
  norm(
    String(name || '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/\b(the|an?|season|part|movie|ova|ona|specials?|tv)\b/g, ' ')
      .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1')
      .replace(/\bwo\b/g, 'o')
      .replace(/\bhe\b/g, 'e'),
  ).replace(/ou|oo/g, 'o').replace(/uu/g, 'u');

const isSameShow = (a, b) => {
  // Two AniList ids are two shows, even under one name (a remake).
  if (a.anilistId && b.anilistId) return a.anilistId === b.anilistId;
  const sameType = !a.type || !b.type || a.type === b.type;
  const sameCount = a.count > 0 && a.count === b.count;
  // Sites disagree about types (TV or ONA), so an equal length counts as much.
  if (a.names.some((name) => b.names.includes(name))) return sameType || sameCount;
  // A film and a special both have one episode, which says little.
  return sameCount && (sameType || a.count > 1);
};

// Tells whether a card is a new title: by AniList id, cover file, or name with type and length.
export const createCatalog = () => {
  const ids = new Set();
  const posters = new Set();
  const shows = new Map(); // name, exact or loose -> shows

  const add = (card) => {
    const poster = posterFile(card.poster);
    const titles = [card.title, card.jname].filter(Boolean);
    const show = {
      anilistId: posterAnilistId(card.poster),
      type: typeOf(card.type),
      count: countOf(card),
      names: titles.map(norm).filter(Boolean),
    };
    const loose = titles.map(looseName).filter((name) => name.length > 5).map((name) => `~${name}`);
    const keys = new Set([...show.names, ...loose]);
    const known = [...keys].flatMap((key) => shows.get(key) || []).find((other) => isSameShow(other, show));
    const isNew = !known && !ids.has(show.anilistId) && !posters.has(poster);

    if (known) known.anilistId ??= show.anilistId;
    if (show.anilistId) ids.add(show.anilistId);
    if (poster) posters.add(poster);
    for (const key of keys) {
      if (!shows.has(key)) shows.set(key, []);
      shows.get(key).push(show);
    }
    return isNew;
  };
  return { add };
};

// ---- the titles that hianime does not list -----------------------------------

const PER_PAGE = 24;
const EXTRAS = JSON.parse(readFileSync(new URL('../extra-titles.json', import.meta.url), 'utf-8'));
const byTitle = [...EXTRAS].sort((a, b) => a.title.localeCompare(b.title, 'en'));

const ALL_LISTS = new Set(['most-popular', 'most-favorite', 'most-watched']);
const TYPE_LISTS = new Set(['tv', 'movie', 'ova', 'ona', 'special']);

// Only for lists without a score, date or status, which these cards do not have.
export const extrasFor = (category) => {
  if (category === 'az-list') return byTitle;
  if (ALL_LISTS.has(category)) return EXTRAS;
  if (TYPE_LISTS.has(category)) return EXTRAS.filter((card) => typeOf(card.type) === category);
  const letter = /^az-list\/([a-z]|other)$/i.exec(category)?.[1].toUpperCase();
  if (!letter) return [];
  return byTitle.filter(({ title }) => (letter === 'OTHER' ? !/^[a-z]/i.test(title) : title[0].toUpperCase() === letter));
};

// One page of a hianime list followed by `extras`. `readOwn(page)` gives hianime's own pages, which have another size.
export const combinedPage = async (readOwn, page, extras) => {
  const first = await readOwn(1);
  const size = first.results.length;
  const lastPage = first.pagination?.totalPages || 1;
  const last = lastPage > 1 ? await readOwn(lastPage) : first;
  const ownTotal = (lastPage - 1) * size + last.results.length;

  const start = (page - 1) * PER_PAGE;
  const end = start + PER_PAGE;
  let own = [];
  if (start < ownTotal) {
    const from = Math.floor(start / size);
    const to = Math.floor((Math.min(end, ownTotal) - 1) / size);
    const pages = await Promise.all(Array.from({ length: to - from + 1 }, (_, i) => readOwn(from + i + 1)));
    own = pages.flatMap(({ results }) => results).slice(start - from * size, end - from * size);
  }
  const totalPages = Math.ceil((ownTotal + extras.length) / PER_PAGE);
  return {
    ...first,
    results: [...own, ...extras.slice(Math.max(0, start - ownTotal), Math.max(0, end - ownTotal))],
    pagination: { currentPage: page, hasNextPage: page < totalPages, totalPages },
  };
};
