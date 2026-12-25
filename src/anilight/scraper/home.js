import { apiGet, mapMedia } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { browse } from './search.js';

const map = (list) => (list?.media || (Array.isArray(list) ? list : [])).filter((m) => m?.slug).map(mapMedia);

// Same buckets as hianime's home; upstream shows no view counts, so there is no topViewed.
export const getAnilightHome = async () => {
  const [home, airing] = await Promise.all([apiGet('/homepage'), browse({ perPage: 12, status: 'RELEASING' })]);
  const trending = map(home.trending);
  return {
    spotlight: trending.filter(({ banner }) => banner).slice(0, 8).map(toSpotlight),
    trending: toTrending(trending),
    featured: { 'Top Airing': airing.items.map(toCard), 'Most Popular': map(home.popular).slice(0, 12).map(toCard) },
    sections: {
      'Latest Episode': map(home.recentlyAddedEpisodes).map(toCard),
      'Top Upcoming': map(home.upcoming).map(toCard),
    },
  };
};

// Upstream's schedule stops on Sunday whatever is asked, so the next episode of
// every airing title fills in the days after it.
const readSlots = async () => {
  const [{ days }, ...pages] = await Promise.all([
    apiGet('/schedule'),
    ...[1, 2, 3].map((page) => apiGet('/filter', { status: 'RELEASING', hideAdult: true, perPage: 50, page })),
  ]);
  const listed = (days || [])
    .flatMap(({ schedules }) => schedules || [])
    .filter(({ anime, airType }) => anime?.slug && airType !== 'dub')
    .map(({ anime, airingAt, episode }) => ({ ...mapMedia(anime), airsAt: airingAt * 1000, episode }));
  const next = pages
    .flatMap(({ media }) => media || [])
    .filter(({ nextAiringEpisode }) => nextAiringEpisode)
    .map((m) => ({ ...mapMedia(m), airsAt: m.nextAiringEpisode.airingAt * 1000, episode: m.nextAiringEpisode.episode }));
  return [...listed, ...next];
};

export const getAnilightSchedule = async () => {
  const [slots, airingList, upcomingList] = await Promise.all([
    readSlots(),
    browse({ perPage: 20, status: 'RELEASING' }),
    browse({ perPage: 15, status: 'NOT_YET_RELEASED' }),
  ]);
  const airing = airingList.items.map(toScheduleRow);
  const upcoming = upcomingList.items.map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length },
    week: buildWeek(slots),
    airing,
    upcoming,
  };
};
