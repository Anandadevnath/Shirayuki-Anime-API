// Writes src/hybrid/catalog.json: one row per anime across all providers.
// Usage: start the server, then `node scripts/build-hybrid-catalog.js [http://localhost:4000]`. Takes about half an hour.
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { toAnimeId } from '../src/hybrid/_shared.js';
import { browse as browseAnikage } from '../src/anikage/scraper/search.js';
import { toCard } from '../src/utils/anime-shape.js';
import { addStats, fetchStats } from './anilist-stats.js';
import { createCatalog, createResolver, fetchDatabase } from './hybrid-catalog.js';

// anikage allows 60 requests a minute, so read 100 titles at a time instead of the route's 24.
const readAnikage = async (page) => {
  const { items, pagination } = await browseAnikage({ page, limit: 100, adult: true });
  return { results: items.map(toCard), pagination };
};

const BASE = process.argv[2] || 'http://localhost:4000';
const OUT = new URL('../src/hybrid/catalog.json', import.meta.url);

// The first provider that has a title gives its id, so the order matters. `gap` is the pause between
// requests in ms, by each site's rate limit. miruro (cursor paging) and animefrenzy (no list) are left out.
const LISTS = [
  { provider: 'hianime', list: 'most-popular', gap: 150, width: 3 },
  { provider: 'anikoto', list: 'az-list', gap: 1100 },
  { provider: 'reanime', list: 'most-popular', gap: 150, width: 2 },
  { provider: 'animex', list: 'most-popular', gap: 2200 },
  { provider: 'anilight', list: 'most-popular', gap: 150 },
  { provider: 'anipm', list: 'most-popular', gap: 150 },
  { provider: 'anikage', read: readAnikage, gap: 1000 },
  { provider: 'nexus', list: 'az-list', gap: 150 },
  { provider: 'anv', list: 'most-popular', gap: 150 },
  { provider: 'xanime', list: 'most-popular', gap: 150 },
  { provider: 'animotvslash', list: 'most-popular', gap: 150 },
];

const RETRY_WAITS = [5_000, 30_000, 120_000, 240_000];

const readRoute = async (provider, list, page) => {
  const res = await fetch(`${BASE}/api/v2/${provider}/browse/${list}?page=${page}`, { signal: AbortSignal.timeout(60_000) });
  const body = await res.json();
  if (!body.success) throw new Error(body.error);
  return body.data;
};

const readPage = async ({ provider, list, read }, page) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await (read ? read(page) : readRoute(provider, list, page));
    } catch (err) {
      if (attempt === RETRY_WAITS.length) throw new Error(`${provider} page ${page}: ${err.message}`);
      await sleep(RETRY_WAITS[attempt]);
    }
  }
};

const readList = async (source) => {
  const { provider, gap, width = 1 } = source;
  const pages = [await readPage(source, 1)];
  const last = pages[0].pagination?.totalPages || 1;
  let next = 2;
  const work = async () => {
    while (next <= last) {
      const page = next++;
      pages[page - 1] = await readPage(source, page);
      if (page % 50 === 0) console.log(`${provider} ${page}/${last}`);
      await sleep(gap);
    }
  };
  await Promise.all(Array.from({ length: width }, work));
  return pages.flatMap(({ results }) => results);
};

const lists = {};
const resolve = createResolver(await fetchDatabase());
const reading = fetchStats();
reading.catch(() => {}); // reported below, when it is awaited

await Promise.all(
  LISTS.map(async (source) => {
    try {
      lists[source.provider] = await readList(source);
      console.log(`${source.provider} done`);
    } catch (err) {
      console.error(`skipped ${err.message}`);
    }
  }),
);
if (!lists.hianime) throw new Error('Without hianime every row would get the id of another provider');

const add = createCatalog(resolve);
const rows = [];
for (const { provider } of LISTS) {
  const before = rows.length;
  for (const card of lists[provider] || []) {
    const row = card.id && card.title && add(card, { trusted: provider === 'hianime' });
    if (row) rows.push({ ...row, id: toAnimeId(provider, row.id) });
  }
  console.log(`${provider}: +${rows.length - before} of ${lists[provider]?.length ?? 0}`);
}
console.log('not found:', addStats(rows, await reading).join(', '));
await writeFile(OUT, `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`);
console.log(`saved ${rows.length} titles`);
