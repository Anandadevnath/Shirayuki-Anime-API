// Writes src/hybrid/extra-titles.json: the anime that hianime does not list but another provider does.
// Usage: start the server, then `node scripts/build-hybrid-catalog.js [http://localhost:4000] [provider ...]`.
// With provider names, only those are read, and the titles in the file stay. Takes about half an hour,
// and saves after each provider, so the file is useful much sooner.
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { stampIds } from '../src/hybrid/_shared.js';
import { browse as browseAnikage } from '../src/anikage/scraper/search.js';
import { toCard } from '../src/utils/anime-shape.js';
import { createCatalog } from '../src/hybrid/scraper/catalog.js';

// anikage allows 60 requests a minute, so read 100 titles at a time instead of the route's 24.
const readAnikage = async (page) => {
  const { items, pagination } = await browseAnikage({ page, limit: 100, adult: true });
  return { results: items.map(toCard), pagination };
};

const BASE = process.argv[2] || 'http://localhost:4000';
const OUT = new URL('../src/hybrid/extra-titles.json', import.meta.url);

// The first provider that has a title gives its id, so the order matters. `gap` is the pause between
// requests in ms, by each site's rate limit. miruro (cursor paging) and animefrenzy (no list) are left out.
const LISTS = [
  { provider: 'hianime', list: 'most-popular', gap: 150, width: 3 },
  { provider: 'anikoto', list: 'az-list', gap: 1100 },
  { provider: 'reanime', list: 'most-popular', gap: 150 },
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

// Everything that has been read so far, without the titles that hianime has.
const save = async (lists) => {
  if (!lists.hianime) return;
  const catalog = createCatalog();
  lists.hianime.forEach((card) => catalog.add(card));
  const extras = kept.filter((card) => catalog.add(card));
  for (const { provider } of LISTS.slice(1)) {
    for (const card of lists[provider] || []) {
      if (!card.id || !card.title || !catalog.add(card)) continue;
      const { id, title, jname, poster, type, episodes } = card;
      extras.push(stampIds(provider, { id: String(id), title, jname, poster, type, episodes }));
    }
  }
  await writeFile(OUT, `[\n${extras.map((card) => JSON.stringify(card)).join(',\n')}\n]\n`);
  console.log(`saved ${extras.length} extra titles from ${Object.keys(lists).join(', ')}`);
};

const only = process.argv.slice(3);
const sources = LISTS.filter(({ provider }) => !only.length || provider === 'hianime' || only.includes(provider));
const kept = only.length ? JSON.parse(await readFile(OUT, 'utf-8')) : [];

const lists = {};
let saving = Promise.resolve();
await Promise.all(
  sources.map(async (source) => {
    try {
      lists[source.provider] = await readList(source);
      console.log(`${source.provider} done: ${lists[source.provider].length} titles`);
      saving = saving.then(() => save(lists));
      await saving;
    } catch (err) {
      console.error(`skipped ${err.message}`);
    }
  }),
);
if (!lists.hianime) process.exitCode = 1;
