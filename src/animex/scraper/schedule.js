import { infoApiGet } from '../_shared.js';
import { buildWeek, toScheduleRow } from '../../utils/anime-shape.js';
import { fetchScheduleLists, mapCatalogItem } from './home.js';

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
export const getAnimexSchedule = async () => {
  const entries = Object.values((await infoApiGet('/api/schedule')) || {})
    .flat()
    .filter(({ id }) => id)
    .sort((a, b) => a.airingAt - b.airingAt);
  // The calendar has no format, so the catalog adds it for the first 30 titles.
  const lists = await fetchScheduleLists([...new Set(entries.map(({ id }) => id))].slice(0, 30));
  const types = new Map([...lists.calendar, ...lists.airing].map(({ id, type }) => [id, type]));

  const week = buildWeek(
    entries.map((entry) => {
      const card = mapCatalogItem(entry);
      return { ...card, type: types.get(card.id), airsAt: entry.airingAt * 1000, episode: entry.episode };
    }),
  );
  const airing = lists.airing.map(toScheduleRow);
  const upcoming = lists.upcoming.map(toScheduleRow);
  const premieres = upcoming.filter(({ premiereDate }) => premiereDate).length;
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length, premieres, tbd: upcoming.length - premieres },
    week,
    airing,
    upcoming,
  };
};
