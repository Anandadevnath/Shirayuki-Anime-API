import { mapMedia, sharedGet } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { browse } from './search.js';

const DAY_MS = 86_400_000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

const joinAirings = ({ data, included }) => {
  const media = new Map((included?.anime || []).filter((m) => !m.is_adult).map((m) => [m.id, mapMedia(m)]));
  return data
    .filter(({ anime_id: id }) => media.has(id))
    .map(({ anime_id: id, air_at: airAt, episode_number: episode, track }) => ({
      ...media.get(id),
      airsAt: Date.parse(airAt),
      episode,
      track,
    }));
};

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
export const getMiruroSchedule = async () => {
  const now = Date.now();
  // Upstream refuses a longer range, and `from` cannot be in the past.
  const range = `from=${isoDay(now)}&to=${isoDay(now + 7 * DAY_MS)}`;
  const [slots, airingList, upcomingList] = await Promise.all([
    sharedGet(`/schedule?${range}&track=raw%2Csub&limit=10000&include=anime`),
    browse({ sort: '-popularity', status: 'RELEASING' }),
    browse({ sort: '-popularity', status: 'NOT_YET_RELEASED' }),
  ]);
  const airing = airingList.items.map(toScheduleRow);
  const upcoming = upcomingList.items.map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length },
    week: buildWeek(joinAirings(slots)),
    airing,
    upcoming,
  };
};

// One card per title: its newest episodes, subbed and dubbed.
const latestEpisodes = (airings) => {
  const latest = new Map();
  const aired = airings.filter(({ airsAt }) => airsAt <= Date.now()).sort((a, b) => b.airsAt - a.airsAt);
  for (const { track, episode, ...media } of aired) {
    const kind = track === 'dub' ? 'dub' : 'sub';
    const entry = latest.get(media.id) || { ...media, episodes: {} };
    entry.episodes[kind] = Math.max(entry.episodes[kind] || 0, episode);
    latest.set(media.id, entry);
  }
  return [...latest.values()].slice(0, 30);
};

// Same buckets as hianime's home; upstream has no view counts, so there is no topViewed.
export const getMiruroHome = async () => {
  const [trendingList, airing, popular, upcoming, newest] = await Promise.all([
    sharedGet('/anime/trending?limit=12&status=RELEASING'),
    browse({ sort: '-popularity', status: 'RELEASING' }),
    browse({ sort: '-popularity' }),
    browse({ sort: '-popularity', status: 'NOT_YET_RELEASED' }),
    sharedGet('/schedule/newest').then(joinAirings, () => []),
  ]);
  const trending = trendingList.data.filter((m) => !m.is_adult).map(mapMedia);
  return {
    spotlight: trending.filter(({ banner }) => banner).slice(0, 8).map(toSpotlight),
    trending: toTrending(trending),
    featured: {
      'Top Airing': airing.items.slice(0, 12).map(toCard),
      'Most Popular': popular.items.slice(0, 12).map(toCard),
    },
    sections: {
      'Latest Episode': latestEpisodes(newest).map(toCard),
      'Top Upcoming': upcoming.items.map(toCard),
    },
  };
};
