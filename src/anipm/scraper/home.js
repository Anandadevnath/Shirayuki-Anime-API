import { absolute, apiGet, mapMedia } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { browse } from './search.js';

const read = async (path, params) => (await apiGet(path, params)).items || [];
const topViewed = async (range) =>
  (await read('/top-watched', { range, view: 'rail' }))
    .slice(0, 10)
    .map(mapMedia)
    .map(({ id, title, poster }, i) => ({ rank: i + 1, id, title, poster }));

// Same buckets as hianime's home.
export const getAnipmHome = async () => {
  const [spotlight, popular, airing, latest, upcoming, day, week, month] = await Promise.all([
    apiGet('/spotlight'),
    browse(),
    browse({ status: 'RELEASING' }),
    read('/new-episodes'),
    read('/upcoming'),
    topViewed('today'),
    topViewed('week'),
    topViewed('month'),
  ]);
  const slides = (spotlight.items || []).map((m) => ({
    ...mapMedia(m),
    banner: absolute(spotlight.heroBackdrops?.[m.anilistId] || m.banner),
  }));
  return {
    spotlight: slides.filter(({ banner }) => banner).map(toSpotlight),
    trending: toTrending(popular.items.slice(0, 10)),
    featured: {
      'Top Airing': airing.items.slice(0, 12).map(toCard),
      'Most Popular': popular.items.slice(0, 12).map(toCard),
    },
    topViewed: { day, week, month },
    sections: {
      'Latest Episode': latest.map(mapMedia).map(toCard),
      'Top Upcoming': upcoming.map(mapMedia).map(toCard),
    },
  };
};

export const getAnipmSchedule = async () => {
  const [slots, airingList, upcomingList] = await Promise.all([
    read('/airing-week'),
    browse({ status: 'RELEASING' }),
    read('/upcoming'),
  ]);
  const airing = airingList.items.slice(0, 20).map(toScheduleRow);
  const upcoming = upcomingList.map(mapMedia).map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length },
    // The site lists dubbed releases and adult titles apart.
    week: buildWeek(
      slots
        .filter(({ kind, adult }) => kind === 'sub' && !adult)
        .map((m) => ({ ...mapMedia(m), airsAt: m.airingAt, episode: m.episode })),
    ),
    airing,
    upcoming,
  };
};
