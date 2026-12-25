import { readFileSync } from 'node:fs';
import { norm, posterAnilistId } from '../_shared.js';

// One row per anime across all providers, made by scripts/build-hybrid-catalog.js. hianime's titles come
// first and have its bare ids; a title that it lacks has the prefixed id of the first provider that lists it.
const ROWS = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf-8'));
const PER_PAGE = 24;

// "TV Special" -> "special", "TV Short" -> "tv", "TV (? eps)" -> "tv"
export const typeOf = (type) => {
  const name = norm(String(type || '').replace(/\(.*/, ''));
  return { tvshort: 'tv', tvspecial: 'special', unknown: '' }[name] ?? name;
};

const collator = new Intl.Collator('en', { numeric: true });
const isLetter = ({ key }) => /^[a-z]/.test(key);
// A to Z first, then digits and symbols.
const byTitle = ROWS.map((card) => ({ card, key: norm(card.title) }))
  .sort((a, b) => isLetter(b) - isLetter(a) || collator.compare(a.key, b.key));

// The rows of "az-list" or "az-list/A" ("other" is digits and symbols), or null for another category.
const azRows = (category) => {
  const [, letter] = /^az-list(?:\/([a-z]|other))?$/i.exec(category) || [null, null];
  if (letter === null) return null;
  if (!letter) return byTitle;
  if (/^other$/i.test(letter)) return byTitle.filter((row) => !isLetter(row));
  return byTitle.filter(({ key }) => key[0] === letter.toLowerCase());
};

// Lists picked out of the catalog by AniList's numbers of users, favourites, and users who watch or finished it.
const RANKINGS = {
  'most-popular': ['popularity', 20_000],
  'most-favorite': ['favourites', 1_000],
  'most-watched': ['watched', 20_000],
};
RANKINGS['most-viewed'] = RANKINGS['most-watched'];
const TYPES = new Set(['tv', 'movie', 'ova', 'ona', 'special', 'music']);

const sortBy = (rows, key) => rows.sort((a, b) => (b[key] || 0) - (a[key] || 0));

const rowsOf = (category) => {
  const az = azRows(category);
  if (az) return az.map(({ card }) => card);
  if (Object.hasOwn(RANKINGS, category)) {
    const [key, least] = RANKINGS[category];
    return sortBy(ROWS.filter((card) => card[key] >= least), key);
  }
  return TYPES.has(category) ? sortBy(ROWS.filter((card) => typeOf(card.type) === category), 'popularity') : null;
};

const lists = new Map();

// A page of a list that comes from the catalog, or null when `category` is not one of them.
export const getCatalogPage = (category, page) => {
  if (!lists.has(category)) {
    const rows = rowsOf(category);
    if (!rows) return null;
    lists.set(category, rows);
  }
  const rows = lists.get(category);
  const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  return {
    results: rows.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    pagination: { currentPage: page, hasNextPage: page < totalPages, totalPages },
  };
};

const byId = new Map(ROWS.map((card) => [card.id, card]));
export const catalogEntry = (animeKey) => byId.get(animeKey);

// The only row with this title or Japanese title, if there is just one.
const byName = new Map();
for (const row of ROWS) {
  for (const name of new Set([norm(row.title), norm(row.jname)])) byName.set(name, byName.has(name) ? null : row);
}
export const catalogEntryByName = (title) => (norm(title) && byName.get(norm(title))) || undefined;

const byAnilistId = new Map(ROWS.filter((row) => row.anilistId).map((row) => [row.anilistId, row]));
export const catalogEntryByAnilistId = (anilistId) => byAnilistId.get(anilistId);
const nameKey = ({ title, jname, type }) => [norm(title), norm(jname), typeOf(type)].join('|');
const byNames = new Map();
for (const row of ROWS) byNames.set(nameKey(row), byNames.has(nameKey(row)) ? null : row); // null: two shows, so unusable

// Gives the anime cards in a provider's answer the ids that they have in a-z, so that one anime has one id everywhere.
export const useCatalogIds = (value) => {
  if (Array.isArray(value)) return value.map(useCatalogIds);
  if (!value || typeof value !== 'object') return value;
  const out = Object.fromEntries(Object.entries(value).map(([key, v]) => [key, useCatalogIds(v)]));
  if (typeof out.id !== 'string' || !out.id.includes('~') || !out.title || byId.has(out.id)) return out;
  const row = byAnilistId.get(posterAnilistId(out.poster)) || (out.jname && byNames.get(nameKey(out)));
  return row ? { ...out, id: row.id } : out;
};
