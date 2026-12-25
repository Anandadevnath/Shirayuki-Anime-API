import { setTimeout as sleep } from 'node:timers/promises';
import { norm } from '../src/hybrid/_shared.js';
import { typeOf } from '../src/hybrid/scraper/catalog.js';

// AniList's 5000 most popular anime (its limit for one list) with their numbers of users.
const QUERY = `query ($page: Int) {
  Page(page: $page, perPage: 50) {
    media(type: ANIME, sort: POPULARITY_DESC) {
      id format episodes synonyms popularity favourites title { english romaji }
      stats { statusDistribution { status amount } }
    }
  }
}`;
const PAGES = 100;
const GAP_MS = 2100; // 30 requests a minute

const readPage = async (page) => {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { page } }),
    });
    if (res.ok) return (await res.json()).data.Page.media;
    if (attempt === 4) throw new Error(`AniList page ${page} answered ${res.status}`);
    await sleep((Number(res.headers.get('retry-after')) || 30) * 1000);
  }
};

export const fetchStats = async () => {
  const stats = [];
  for (let page = 1; page <= PAGES; page++) {
    for (const { id, format, episodes, synonyms, popularity, favourites, title, stats: s } of await readPage(page)) {
      const watched = (s?.statusDistribution || [])
        .filter(({ status }) => status === 'COMPLETED' || status === 'CURRENT')
        .reduce((sum, { amount }) => sum + amount, 0);
      stats.push({ id, type: format, episodes, names: [title.romaji, title.english, ...synonyms].filter(Boolean), popularity, favourites, watched });
    }
    await sleep(GAP_MS);
  }
  return stats;
};

// Adds { popularity, favourites, watched } to the rows, and the AniList id to those that lack it.
// Gives the titles that no row was found for.
export const addStats = (rows, stats) => {
  const byId = new Map(rows.filter((r) => r.anilistId).map((r) => [r.anilistId, r]));
  const byName = new Map();
  const written = (name) => String(name).toLowerCase().replace(/[’`]/g, "'").trim();
  for (const row of rows) {
    for (const key of new Set([row.title, row.jname].filter(Boolean).flatMap((n) => [written(n), `~${norm(n)}`]))) {
      byName.set(key, [...(byName.get(key) || []), row]);
    }
  }
  const missing = [];
  for (const { id, type, episodes, names, popularity, favourites, watched } of stats) {
    const fits = (row) => {
      const count = Math.max(row.episodes?.sub || 0, row.episodes?.dub || 0, row.episodes?.total || 0);
      return !row.anilistId && !row.popularity && (typeOf(row.type) === typeOf(type) || (count > 0 && count === episodes));
    };
    const find = (keys) => keys.flatMap((key) => byName.get(key) || []).find(fits);
    // The romaji and English names as they are written first: "Love is War" and "Love is War?" are two seasons.
    const row = byId.get(id) || find(names.slice(0, 2).map(written)) || find(names.map((n) => `~${norm(n)}`));
    if (row) Object.assign(row, { anilistId: id, popularity, favourites, watched });
    else missing.push(names[0]);
  }
  return missing;
};
