import { apiGet, mapMedia } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { browse } from './search.js';

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const read = async (path, params) => ((await apiGet(path, params)).data || []).map(mapMedia);

const readTop = async (period) =>
  (await read('/popular', { period })).slice(0, 10).map(({ id, title, poster }, i) => ({ rank: i + 1, id, title, poster }));

// Same buckets as hianime's home.
export const getNexusHome = async () => {
  const [featured, trending, popular, airing, latest, day, week, month] = await Promise.all([
    read('/featured'),
    read('/discover', { sort: 'trending', perPage: 10, includes: ['poster'] }),
    read('/discover', { sort: 'popular', period: 'all', perPage: 12, includes: ['poster'] }),
    browse({ status: ['Currently Airing'], perPage: 12 }),
    read('/latest'),
    readTop('day'),
    readTop('week'),
    readTop('month'),
  ]);
  return {
    spotlight: featured.map(toSpotlight),
    trending: toTrending(trending),
    featured: { 'Top Airing': airing.items.map(toCard), 'Most Popular': popular.map(toCard) },
    topViewed: { day, week, month },
    sections: { 'Latest Episode': latest.map(toCard) },
  };
};

// Upstream names a weekday and a UTC time ("Sunday", "15:00:00") but no episode number.
// Titles without both are left out.
const nextAiring = ({ release_day: day, broadcast }) => {
  const weekday = WEEKDAYS.indexOf(day);
  if (weekday < 0 || !broadcast) return null;
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  const [hours, minutes] = broadcast.split(':').map(Number);
  const inDays = (weekday - new Date(today).getUTCDay() + 7) % 7;
  return today + inDays * DAY_MS + (hours * 60 + minutes) * 60_000;
};

export const getNexusSchedule = async () => {
  const [{ data }, airingList] = await Promise.all([
    apiGet('/schedule'),
    browse({ status: ['Currently Airing'], perPage: 20 }),
  ]);
  const slots = (data || []).map((m) => ({ ...mapMedia(m), airsAt: nextAiring(m) })).filter(({ airsAt }) => airsAt);
  const airing = airingList.items.map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: 0 },
    week: buildWeek(slots),
    airing,
    upcoming: [],
  };
};
