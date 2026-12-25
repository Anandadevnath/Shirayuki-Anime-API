// Run with: node --test src/hybrid/hybrid.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyResult, firstOf, isSiteDown, parseAnimeId, parseEpisodeQuery, parseServer, stampIds } from './_shared.js';
import { combinedPage, createCatalog } from './scraper/catalog.js';
import { isSameTitle, pickCandidates } from './scraper/match.js';

test('ids round-trip and reject unknown providers and paths', () => {
  assert.deepEqual(parseAnimeId('one-piece-1'), { key: 'one-piece-1', provider: 'hianime', id: 'one-piece-1' });
  assert.equal(parseAnimeId('21').anilistId, 21);
  assert.equal(parseAnimeId('animex~one-piece-21').provider, 'animex');
  const { anime, ep } = parseEpisodeQuery({ episodeId: 'miruro~154587~5' });
  assert.deepEqual([anime.provider, anime.id, ep], ['miruro', '154587', 5]);
  assert.equal(parseEpisodeQuery({ animeEpisodeId: 'one-piece-1', ep: '17.5' }).ep, 17.5);
  for (const bad of ['scrapling~x', '..', 'animex~../../x', '', 'constructor~x']) assert.throws(() => parseAnimeId(bad));
  assert.throws(() => parseEpisodeQuery({ episodeId: '9227' }));
});

test('servers parse from ids and from shown names', () => {
  assert.equal(parseServer('auto'), null);
  assert.deepEqual(parseServer('hianime:HD-1'), { provider: 'hianime', server: 'HD-1' });
  assert.deepEqual(parseServer('AnimeX nero'), { provider: 'animex', server: 'nero' });
  assert.throws(() => parseServer('scrapling:x'));
});

test('stamping prefixes anime ids only', () => {
  const data = { relations: [{ id: 'a' }], characters: [{ id: '7' }] };
  assert.deepEqual(stampIds('animex', data), { relations: [{ id: 'animex~a' }], characters: [{ id: '7' }] });
  assert.deepEqual(stampIds('hianime', data), data);
});

test('a remake with the same name is not the same title', () => {
  const target = { title: 'Fruits Basket', type: 'TV', episodes: { sub: 26 }, anilistId: 120 };
  const remake = { id: 'x', title: 'Fruits Basket', type: 'TV', episodes: { sub: 25 }, poster: 'https://a/bx105334-abc.jpg' };
  assert.equal(pickCandidates(target, [remake]).length, 0);
  assert.equal(isSameTitle(target, remake, { anilistId: 105334 }), false);
  assert.equal(isSameTitle({ ...target, type: 'Movie' }, remake, null), false);
  assert.equal(pickCandidates({ ...target, anilistId: 105334 }, [remake])[0].sure, true);
});

test('firstOf falls through errors, hedges slow tasks and keeps an empty answer', async () => {
  const fail = async () => { throw new Error('down'); };
  assert.equal(await firstOf([fail, async () => 2]), 2);
  assert.equal(await firstOf([() => new Promise(() => {}), async () => 2], { delay: 5 }), 2);
  assert.equal(await firstOf([fail, async () => { throw emptyResult('none'); }]), 'none');
  await assert.rejects(firstOf([fail, fail]), /down/);
  await assert.rejects(firstOf([]));
});

test('only a win over a busy provider is provisional', async () => {
  let provisional = 0;
  const options = { delay: 5, onProvisional: () => provisional++ };
  await firstOf([async () => { throw new Error('down'); }, async () => 2], options);
  assert.equal(provisional, 0);
  await firstOf([() => new Promise(() => {}), async () => 2], options);
  assert.equal(provisional, 1);
});

test('a slow page does not mark a site as down', () => {
  const timeout = { status: 504, timeout: true };
  assert.equal(isSiteDown(timeout, '/schedule'), false);
  assert.equal(isSiteDown(timeout, '/anime/x/seasons'), false);
  assert.equal(isSiteDown(timeout, '/search?q=x'), true);
  assert.equal(isSiteDown({ status: 403 }, '/schedule'), true);
});

test('the catalog keeps remakes and drops repeats', () => {
  const { add } = createCatalog();
  const poster = (id) => `https://a/bx${id}-abc.jpg`;
  assert.equal(add({ title: 'Fruits Basket', type: 'TV' }), true);
  assert.equal(add({ title: 'FRUITS BASKET!', type: 'tv', poster: poster(120) }), false);
  assert.equal(add({ title: 'Fruits Basket', type: 'TV', poster: poster(105334) }), true);
  assert.equal(add({ title: 'Other name', type: 'TV', poster: poster(120) }), false);
  assert.equal(add({ title: 'Fruits Basket', type: 'Movie' }), true);
  assert.equal(add({ title: 'ReLIFE', type: 'TV', episodes: { sub: 13 } }), true);
  assert.equal(add({ title: 'ReLIFE', type: 'ONA', episodes: { sub: 13 } }), false);
  assert.equal(add({ title: 'No Guns Life 2nd Season', type: 'TV', episodes: { sub: 12 } }), true);
  assert.equal(add({ title: 'No Guns Life Season 2', type: 'TV', episodes: { sub: 12 } }), false);
  assert.equal(add({ title: 'No Guns Life', type: 'TV', episodes: { sub: 12 } }), true);
});

test('combined pages hold every title once, in order', async () => {
  const own = Array.from({ length: 65 }, (_, i) => `own${i}`);
  const extras = Array.from({ length: 31 }, (_, i) => `extra${i}`);
  const readOwn = async (n) => ({ results: own.slice((n - 1) * 30, n * 30), pagination: { totalPages: 3 } });
  const pages = await Promise.all([1, 2, 3, 4, 5].map((n) => combinedPage(readOwn, n, extras)));
  assert.deepEqual(pages.flatMap((p) => p.results), [...own, ...extras]);
  assert.deepEqual(pages.map((p) => p.results.length), [24, 24, 24, 24, 0]);
  assert.deepEqual(pages[3].pagination, { currentPage: 4, hasNextPage: false, totalPages: 4 });
});
