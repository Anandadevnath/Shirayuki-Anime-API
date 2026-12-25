import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, toHash, chunk, skipAt, labelServers, pickTrack } from './lib.js';

test('hash routes survive ids with ~, / and spaces', () => {
  const parts = ['watch', 'anikoto~a b/c', 'anikoto~a b/c~1'];
  assert.deepEqual(parseHash(toHash(...parts)), parts);
  assert.deepEqual(parseHash(''), []);
  assert.deepEqual(parseHash('#/anime/%'), ['not-found']);
});

test('chunk keeps every episode', () => {
  assert.deepEqual(chunk([1, 2, 3], 2), [[1, 2], [3]]);
  assert.deepEqual(chunk([], 2), []);
});

test('skipAt finds the part that is playing', () => {
  const parts = { intro: { start: 31, end: 111 }, outro: null };
  assert.equal(skipAt(30, parts), null);
  assert.equal(skipAt(31, parts).to, 111);
  assert.equal(skipAt(111, parts), null);
  assert.equal(skipAt(0, { intro: { start: 0, end: 0 } }), null);
});

test('labelServers hides providers and numbers equal names', () => {
  const servers = [{ serverId: 'auto' }, { provider: 'animex', serverId: 'animex:nero' }, { provider: 'anikoto', serverId: 'anikoto:VidPlay' }, { provider: 'xanime', serverId: 'xanime:Vidplay' }];
  assert.deepEqual(labelServers(servers).map(({ label }) => label), ['nero', 'VidPlay', 'Vidplay (2)']);
});

test('pickTrack prefers full English subtitles', () => {
  const pick = (...labels) => pickTrack(labels.map((label) => ({ label })))?.label;
  assert.equal(pick('Arabic', 'English (Signs & Songs)', 'English (Full Subtitles)'), 'English (Full Subtitles)');
  assert.equal(pick('Arabic', 'German'), 'Arabic');
  assert.equal(pick(), undefined);
  assert.equal(pickTrack([{ label: 'French' }, { label: 'German', default: true }]).label, 'German');
});
