import { LIST_ORDER } from '../_shared.js';
import { groupSlots, idOf } from './schedule.js';

// The lists of the home page, made of what most sites agree on. Each provider has one vote per list.
// Left out: anv, because its lists are mostly anikoto's, and xanime, because it has few.
export const VOTERS = LIST_ORDER.filter((p) => p !== 'anv' && p !== 'xanime');

const MIN_VOTES = 3;
const RANK_OFFSET = 10; // a high offset makes the number of sites count for more than the place on one of them

// Lists that are not what their name says: all-time popular titles as trending, and airing titles from A to Z.
const LIST_FIXES = {
  trending: { anipm: (home) => home.topViewed?.day, animotvslash: (home) => home.topViewed?.week },
  'Top Airing': { nexus: () => null },
};
const readTrending = (home) => home.trending;

// `answers` are { provider, data }, where `data` is a home page and `read(data)` gives the list to vote on.
// Titles with too few votes are left out. Returns [] when fewer than `least` providers have the list.
export const vote = (answers, name, read = readTrending, { least = MIN_VOTES, max = 12 } = {}) => {
  const lists = answers
    .filter(({ provider }) => VOTERS.includes(provider))
    .map(({ provider, data }) => ({ provider, items: (LIST_FIXES[name]?.[provider] ?? read)(data) ?? [] }))
    .filter(({ items }) => items.length)
    .sort((a, b) => LIST_ORDER.indexOf(a.provider) - LIST_ORDER.indexOf(b.provider));
  if (lists.length < least) return [];
  const slots = lists.flatMap(({ provider, items }) => items.map((item, i) => ({ provider, item, place: i + 1 })));

  return groupSlots(slots)
    .map((group) => {
      const places = new Map();
      for (const { provider, place } of group.slots) places.set(provider, Math.min(place, places.get(provider) ?? Infinity));
      const score = [...places.values()].reduce((sum, place) => sum + 1 / (RANK_OFFSET + place), 0);
      return { group, id: idOf(group), score, votes: places.size };
    })
    .filter(({ id, votes }) => id && votes >= least)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map(({ group, id }, i) => {
      const valueOf = (key) => group.slots.find(({ item }) => item[key])?.item[key];
      const episodes = group.slots.find(({ item }) => item.episodes?.sub || item.episodes?.dub)?.item.episodes;
      return { rank: i + 1, id, title: valueOf('title'), jname: valueOf('jname'), poster: valueOf('poster'), type: valueOf('type'), episodes };
    });
};
