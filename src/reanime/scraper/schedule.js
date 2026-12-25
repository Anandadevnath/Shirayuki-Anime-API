import { apiGet, mapAnimeCard } from '../_shared.js';
import { buildWeek, toScheduleRow } from '../../utils/anime-shape.js';
import { searchCards } from './search.js';

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
// Upstream serves calendar weeks, so the 7 days come from this week and the next.
// Its cards have no premiere date, so airing/upcoming have none.
export const getReanimeSchedule = async () => {
  const [current, next, airingList, upcomingList] = await Promise.all([
    apiGet('/schedule'),
    apiGet('/schedule', { week: 1 }), // an offset from the current week
    searchCards({ perPage: 20, filters: { status: 'RELEASING' } }),
    searchCards({ perPage: 15, filters: { status: 'NOT_YET_RELEASED' } }),
  ]);

  const week = buildWeek(
    [current, next]
      .flatMap((data) => data?.schedule || [])
      .flatMap((day) => day.episodes || [])
      .filter((ep) => ep.air_type !== 'dub' && ep.episode_date)
      .map((ep) => ({ ...mapAnimeCard(ep), airsAt: Date.parse(ep.episode_date), episode: ep.episode_number })),
  );
  const airing = airingList.cards.map(toScheduleRow);
  const upcoming = upcomingList.cards.map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length },
    week,
    airing,
    upcoming,
  };
};
