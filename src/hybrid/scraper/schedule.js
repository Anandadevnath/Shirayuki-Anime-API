import { LIST_ORDER, norm, parseAnimeId, posterAnilistId, stampIds, withTimeout } from '../_shared.js';
import { catalogEntry, catalogEntryByAnilistId, catalogEntryByName, useCatalogIds } from './catalog.js';
import { getIdentity, knownAnilistId } from './match.js';

// One week made of every provider's week. All of them give days and times in UTC.

const WEEK_TIMEOUT_MS = 8000;
const IDENTITY_TIMEOUT_MS = 5000; // a list may take 15 seconds in all
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// One id that this API cannot read must not cost the whole list.
const anilistIdOf = (id) => {
  try {
    return knownAnilistId(parseAnimeId(id));
  } catch {
    return null;
  }
};

// { anilistId, names } of a slot's title. `identity` is what its own provider says about it, when that was asked.
const identify = (item, identity) => {
  const row = catalogEntry(item.id) ?? catalogEntryByName(item.title);
  const anilistId =
    posterAnilistId(item.poster) ?? anilistIdOf(item.id) ?? identity?.anilistId ?? row?.anilistId ?? null;
  const rowNames = row && (!row.anilistId || row.anilistId === anilistId) ? [row.title, row.jname] : [];
  const names = [item.title, item.jname, identity?.title, identity?.jname, ...rowNames].map(norm).filter(Boolean);
  return { anilistId, names };
};

const isSameAnime = (a, b) =>
  a.anilistId && b.anilistId ? a.anilistId === b.anilistId : [...a.names].some((name) => b.names.has(name));

// Puts the slots of one anime together: { anilistId, names, slots }.
export const groupSlots = (slots, identities = new Map()) => {
  let groups = [];
  for (const slot of slots) {
    const { anilistId, names } = identify(slot.item, identities.get(slot.item.id));
    const group = { anilistId, names: new Set(names), slots: [slot] };
    for (const other of groups.filter((g) => isSameAnime(g, group))) {
      // An id that was taken over from the first match can rule out the next one.
      if (!isSameAnime(other, group)) continue;
      group.anilistId ??= other.anilistId;
      for (const name of other.names) group.names.add(name);
      group.slots = [...other.slots, ...group.slots];
      groups = groups.filter((g) => g !== other);
    }
    groups.push(group);
  }
  return groups;
};

// The id that the anime has in a-z, or else its id on the first provider.
export const idOf = ({ anilistId, slots }) =>
  (slots.find(({ item }) => catalogEntry(item.id))?.item ?? catalogEntryByAnilistId(anilistId) ?? slots.find(({ item }) => item.id)?.item)?.id;

// The first provider's slots. A slot of another one is added only when it is one more episode of the week and both
// number the episodes alike. Otherwise it is the same episode at another hour (raw or subbed).
const pickSlots = (group) => {
  const { slots } = group;
  const byProvider = LIST_ORDER.map((p) => slots.filter((s) => s.provider === p).map((s) => s.item)).filter((s) => s.length);
  const [first] = byProvider;
  const picked = [...first];
  const isPicked = ({ episodeNumber }) => episodeNumber && picked.some((p) => p.episodeNumber === episodeNumber);
  for (const items of byProvider.slice(1)) {
    if (!items.some(isPicked)) continue;
    picked.push(...items.filter((item) =>
      item.episodeNumber && !isPicked(item) && !picked.some((p) => p.premiereDate === item.premiereDate)));
  }
  const valueOf = (key) => slots.find(({ item }) => item[key])?.item[key];
  const { title, poster } = first[0];
  const id = idOf(group);
  return picked.map((item) => ({
    ...item,
    id,
    title,
    poster: poster ?? valueOf('poster'),
    type: item.type ?? valueOf('type'),
    episodeNumber: item.episodeNumber ?? valueOf('episodeNumber'),
  }));
};

const slotsOf = (answers) =>
  answers.flatMap(({ provider, data }) => data.week.flatMap(({ items }) => items.map((item) => ({ provider, item }))));

// `answers` are { provider, data }, and `identities` maps an anime id to { title, jname, anilistId }.
export const mergeWeeks = (answers, identities = new Map()) => {
  const items = groupSlots(slotsOf(answers), identities)
    .flatMap(pickSlots)
    .sort((a, b) => (a.airTime || '~').localeCompare(b.airTime || '~'));
  return DAYS.map((day) => ({ day, items: items.filter(({ weekday }) => weekday === day) })).filter(({ items }) => items.length);
};

// Asks the providers about the titles that have no AniList id, because names alone leave one anime in the week twice.
const readIdentities = async (api, answers) => {
  const ids = new Set(slotsOf(answers).filter(({ item }) => !identify(item).anilistId).map(({ item }) => item.id));
  const found = new Map();
  await Promise.all([...ids].map(async (id) => {
    try {
      found.set(id, await withTimeout(getIdentity(api, parseAnimeId(id)), IDENTITY_TIMEOUT_MS, id));
    } catch (err) {
      if (err.timeout) api.onProvisional();
    }
  }));
  return found;
};

export const getHybridSchedule = async (api) => {
  const results = await Promise.allSettled(LIST_ORDER.map(async (provider) => ({
    provider,
    data: useCatalogIds(stampIds(provider, await api.get(provider, '/schedule', WEEK_TIMEOUT_MS))),
  })));
  const answers = results.map(({ value }) => value).filter((answer) => answer?.data.week?.length);
  if (!answers.length) throw results.find(({ reason }) => reason)?.reason ?? new Error('No provider has a schedule');
  // hianime needs up to 20 seconds when it has nothing cached. It goes on in the background, for the next request.
  if (results.some(({ reason }) => reason?.timeout)) api.onProvisional();
  const [{ provider, data }] = answers;
  return { ...data, week: mergeWeeks(answers, await readIdentities(api, answers)), provider };
};
