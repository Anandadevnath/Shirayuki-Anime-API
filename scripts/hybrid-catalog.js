// Merges the lists of all providers into one row per anime. Used by build-hybrid-catalog.js.
import { zstdDecompressSync } from 'node:zlib';
import { norm, posterAnilistId } from '../src/hybrid/_shared.js';
import { typeOf } from '../src/hybrid/scraper/catalog.js';

// Every anime with its other names and its ids on AniList and MAL (ODbL licence).
const DATABASE_URL =
  'https://github.com/manami-project/anime-offline-database/releases/latest/download/anime-offline-database-minified.json.zst';

export const fetchDatabase = async () => {
  const res = await fetch(DATABASE_URL);
  if (!res.ok) throw new Error(`Anime database answered ${res.status}`);
  return JSON.parse(zstdDecompressSync(Buffer.from(await res.arrayBuffer())).toString('utf-8')).data;
};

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

const push = (map, key, value) => (map.has(key) ? map.get(key).push(value) : map.set(key, [value]));

// Finds a card in the database: { entry, sure }, or null.
export const createResolver = (database) => {
  const byAnilist = new Map();
  const byName = new Map();
  const byLoose = new Map();
  const idOf = (sources, pattern) => Number(sources.map((url) => pattern.exec(url)?.[1]).find(Boolean)) || null;
  for (const { sources, title, type, episodes, synonyms = [] } of database) {
    const entry = {
      anilistId: idOf(sources, /anilist\.co\/anime\/(\d+)/),
      malId: idOf(sources, /myanimelist\.net\/anime\/(\d+)/),
      type: typeOf(type),
      count: episodes || 0,
      main: norm(title),
    };
    if (entry.anilistId) byAnilist.set(entry.anilistId, entry);
    const names = [title, ...synonyms];
    for (const name of new Set(names.map(norm))) if (name) push(byName, name, entry);
    for (const name of new Set(names.map(looseName))) if (name.length > 5) push(byLoose, name, entry);
  }

  return (card) => {
    const anilistId = posterAnilistId(card.poster);
    if (byAnilist.has(anilistId)) return { entry: byAnilist.get(anilistId), sure: true };
    const names = [...new Set([card.title, card.jname].map(norm).filter(Boolean))];
    const type = typeOf(card.type);
    const count = countOf(card);
    const exact = names.map((name) => byName.get(name) || []);
    const candidates = exact.some((list) => list.length)
      ? new Set(exact.flat())
      : new Set([card.title, card.jname].flatMap((name) => byLoose.get(looseName(name)) || []));

    const scored = [...candidates]
      .map((entry) => {
        const sameType = type === entry.type;
        const sameCount = count > 0 && count === entry.count;
        const allNames = names.length > 1 && exact.every((list) => list.includes(entry));
        const score = 3 * allNames + 3 * sameCount + 2 * sameType + names.includes(entry.main);
        return { entry, score, fits: sameType || sameCount || !type, sure: sameType && (sameCount || allNames) };
      })
      .filter(({ fits }) => fits)
      .sort((a, b) => b.score - a.score);
    // A tie means that it could be either of two shows.
    if (!scored.length || scored[0].score === scored[1]?.score) return null;
    return scored[0];
  };
};

const isSameShow = (a, b) => {
  if (a.entry && b.entry) return a.entry === b.entry;
  const sameType = !a.type || !b.type || a.type === b.type;
  const sameCount = a.count > 0 && a.count === b.count;
  // Sites disagree about types (TV or ONA), so an equal length counts as much.
  if (a.names.some((name) => b.names.includes(name))) return sameType || sameCount;
  // A film and a special both have one episode, which says little.
  return sameCount && (sameType || a.count > 1);
};

// `add(card)` gives the row of a new anime, or null for one that is already there. With `trusted`, the site's own
// entries count as different shows unless they are written the same ("Love is War" and "Love is War?" are two seasons).
export const createCatalog = (resolve) => {
  const posters = new Set();
  const written = new Set();
  const usedEntries = new Set();
  const shows = new Map(); // database entry, exact name or loose name -> shows

  return (card, { trusted = false } = {}) => {
    const found = resolve(card);
    const exact = JSON.stringify([card.title, card.jname, card.type, countOf(card)]);
    const titles = [card.title, card.jname].filter(Boolean);
    const show = { entry: found?.entry, type: typeOf(card.type), count: countOf(card), names: titles.map(norm).filter(Boolean) };
    const loose = titles.map(looseName).filter((name) => name.length > 5).map((name) => `~${name}`);
    const keys = new Set([...(show.entry ? [show.entry] : []), ...show.names, ...loose]);
    const poster = posterFile(card.poster);
    const known = trusted
      ? written.has(exact)
      : posters.has(poster) || [...keys].some((key) => shows.get(key)?.some((other) => isSameShow(other, show)));

    written.add(exact);
    if (poster) posters.add(poster);
    for (const key of keys) push(shows, key, show);
    if (known) return null;
    const { id, title, jname, type, episodes } = card;
    const sure = found?.sure && !usedEntries.has(found.entry);
    if (found) usedEntries.add(found.entry);
    const ids = sure ? { anilistId: found.entry.anilistId ?? undefined, malId: found.entry.malId ?? undefined } : {};
    return { id: String(id), title, jname, poster: card.poster, type, episodes, ...ids };
  };
};
