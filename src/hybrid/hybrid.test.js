// Run with: node --test src/hybrid/hybrid.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { bestOf, emptyResult, firstOf, isSiteDown, parseAnimeId, parseEpisodeQuery, parseServer, stampIds } from './_shared.js';
import { getCatalogPage, useCatalogIds } from './scraper/catalog.js';
import { createCatalog, createResolver } from '../../scripts/hybrid-catalog.js';
import { addStats } from '../../scripts/anilist-stats.js';
import { isSameTitle, pickCandidates } from './scraper/match.js';
import { mergeWeeks } from './scraper/schedule.js';
import { vote } from './scraper/votes.js';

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

test('the catalog has one row per anime', () => {
  const entry = (id, title, type, episodes, synonyms = []) => ({ sources: [`https://anilist.co/anime/${id}`], title, type, episodes, synonyms });
  const add = createCatalog(createResolver([
    entry(120, 'Fruits Basket', 'TV', 26),
    entry(105334, 'Fruits Basket 1st Season', 'TV', 25, ['Fruits Basket (2019)', 'Fruits Basket']),
    entry(21, 'One Piece', 'TV', 0, ['ワンピース', 'OP']),
  ]));
  const isNew = (title, type, sub, rest) => Boolean(add({ id: 'x', title, type, episodes: { sub }, ...rest }));
  assert.equal(add({ id: 1, title: 'One Piece', type: 'TV', jname: 'OP' }).anilistId, 21);
  assert.equal(isNew('ワンピース', 'TV', 1100), false);
  assert.equal(isNew('Fruits Basket', 'TV', 26), true);
  assert.equal(isNew('Fruits Basket', 'TV', 25), true);
  assert.equal(isNew('Furuba', 'TV', 25, { poster: 'https://a/bx105334-abc.jpg' }), false);
  const own = { type: 'TV', episodes: { sub: 12 } };
  assert.ok(add({ id: 2, title: 'Love is War', ...own }, { trusted: true }));
  assert.ok(add({ id: 3, title: 'Love is War?', ...own }, { trusted: true }));
  assert.equal(add({ id: 4, title: 'Love is War', ...own }, { trusted: true }), null);
  // Not in the database: compare names, types and lengths.
  assert.equal(isNew('ReLIFE', 'TV', 13), true);
  assert.equal(isNew('ReLIFE', 'ONA', 13), false);
  assert.equal(isNew('No Guns Life 2nd Season', 'TV', 12), true);
  assert.equal(isNew('No Guns Life Season 2', 'TV', 12), false);
  assert.equal(isNew('No Guns Life', 'TV', 12), true);
});

test('every list is a part of a-z, in its own order', () => {
  const read = (category) => {
    const { totalPages } = getCatalogPage(category, 1).pagination;
    return Array.from({ length: totalPages }, (_, i) => getCatalogPage(category, i + 1).results).flat();
  };
  const all = read('az-list');
  const ids = new Set(all.map(({ id }) => id));
  assert.equal(ids.size, all.length);
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'other'].map((l) => read(`az-list/${l}`).length);
  assert.equal(letters.reduce((a, b) => a + b), all.length);
  for (const [category, key] of [['most-popular', 'popularity'], ['most-favorite', 'favourites'], ['most-watched', 'watched']]) {
    const rows = read(category);
    assert.ok(rows.length > 100 && rows.length < all.length / 4);
    assert.ok(rows.every((row, i) => ids.has(row.id) && (i === 0 || row[key] <= rows[i - 1][key])));
  }
  assert.equal(getCatalogPage('top-airing', 1), null);
});

test('stats go to the season they belong to', () => {
  const rows = ['Love is War', 'Love is War?'].map((title) => ({ title, type: 'TV', episodes: { sub: 12 } }));
  const stat = (id, name) => ({ id, type: 'TV', episodes: 12, names: [name], popularity: id });
  assert.deepEqual(addStats(rows, [stat(2, 'Love is War?'), stat(1, 'Love is War'), stat(3, 'Gone')]), ['Gone']);
  assert.deepEqual(rows.map(({ anilistId }) => anilistId), [1, 2]);
});

test('bestOf compares what answers in time and skips failures', async () => {
  const after = (ms, value) => () => new Promise((resolve) => { setTimeout(resolve, ms, value); });
  const fail = async () => { throw new Error('down'); };
  const options = { width: 3, grace: 40, score: (n) => n, enough: (n) => n >= 1080 };
  assert.equal(await bestOf([after(1, 480), after(10, 720), after(500, 1000)], options), 720);
  assert.equal(await bestOf([after(1, 1080), after(10, 2000)], options), 1080);
  assert.equal(await bestOf([fail, fail, fail, after(1, 5)], options), 5);
  await assert.rejects(bestOf([fail, fail], options), /down/);
  await assert.rejects(bestOf([after(200, 1)], { ...options, deadline: 10 }), { status: 504 });
});

test('cards of other providers get the a-z id', () => {
  const [row] = getCatalogPage('most-popular', 1).results;
  const poster = `https://a/bx${row.anilistId}-abc.jpg`;
  const { results } = useCatalogIds({ results: [{ id: 'animex~x', title: 'x', poster }, { id: 'animex~y', title: 'No such show' }] });
  assert.deepEqual(results.map(({ id }) => id), [row.id, 'animex~y']);
});

test('the week merges all providers without repeating an anime', () => {
  const item = (id, title, episode, date, weekday, airTime = '10:00') =>
    ({ id, title, episodeNumber: `Episode ${episode}`, premiereDate: date, weekday, airTime });
  const answer = (provider, ...items) => ({ provider, data: { week: [{ day: 'any', items }] } });
  const week = mergeWeeks(
    [
      answer('hianime', item('zz-a-1', 'Zz Alpha', 5, '2026-12-25', 'Friday')),
      answer('miruro',
        item('miruro~999000001', 'Zz Arufa', 5, '2026-12-24', 'Thursday'), // the same episode, raw
        item('miruro~999000001', 'Zz Arufa', 6, '2026-12-28', 'Monday'), // one more episode
        item('miruro~999000002', 'Zz Beta', 5, '2026-12-25', 'Friday', '09:00')), // another show with that episode
      answer('xanime', item('xanime~1-zz-beta', 'ZZ BETA!', 5, '2026-12-25', 'Friday')),
      answer('nexus', item('nexus~q', 'Zz Beta', 1, '2026-12-26', 'Saturday')), // a remake with the same name
    ],
    new Map([['zz-a-1', { anilistId: 999000001 }], ['nexus~q', { anilistId: 999000003 }]]),
  );
  assert.deepEqual(week.map(({ day, items }) => [day, items.map(({ id, episodeNumber }) => `${id} ${episodeNumber}`)]), [
    ['Monday', ['zz-a-1 Episode 6']],
    ['Friday', ['miruro~999000002 Episode 5', 'zz-a-1 Episode 5']],
    ['Saturday', ['nexus~q Episode 1']],
  ]);
});

test('trending keeps what three sites share, most shared first', () => {
  const home = (provider, ...titles) =>
    ({ provider, data: { trending: titles.map((title) => ({ id: `${provider}~${title.replace(' ', '-')}`, title: `Zz ${title}` })) } });
  const answers = [
    home('hianime', 'only here', 'three', 'four'),
    home('anikoto', 'copied', 'three', 'four'),
    home('anv', 'copied', 'three', 'four'), // anikoto's list again, so it has no vote
    home('reanime', 'copied', 'four', 'three'),
    home('miruro', 'four', 'unreadable id é'),
    { provider: 'anipm', data: { trending: [{ id: 'anipm~x', title: 'Zz copied' }] } }, // all-time popular
  ];
  assert.deepEqual(vote(answers, 'trending').map(({ rank, title }) => [rank, title]), [[1, 'Zz four'], [2, 'Zz three']]);
  assert.deepEqual(vote(answers.slice(0, 2), 'trending'), []); // two sites are too few to compare
});
