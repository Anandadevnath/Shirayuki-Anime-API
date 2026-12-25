import { mapMedia, pageData } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { browse } from './search.js';

const DAY_MS = 86_400_000;

// Airings from a week ago to a week ahead, oldest first. The first entry of
// upstream's list only holds the range.
const readAirings = async () =>
  ((await pageData('/schedule')).page.schedule || [])
    .flatMap((day) => day.schedule || [])
    .filter(({ media }) => media?.slug)
    .map(({ media, airingAt, episode }) => ({ ...mapMedia(media), airsAt: airingAt * 1000, episode }))
    .sort((a, b) => a.airsAt - b.airsAt);

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
// Upstream's cards have no premiere date, so airing/upcoming have none.
export const getAnikageSchedule = async () => {
  const [slots, airingList, upcomingList] = await Promise.all([
    readAirings(),
    browse({ limit: 20, status: 'RELEASING' }),
    browse({ limit: 15, status: 'NOT_YET_RELEASED' }),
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

const toTopViewed = (chart) => {
  const cards = new Map(Object.values(chart?.cards || {}).map((card) => [card.slug, card]));
  const ranked = (top = []) =>
    top
      .filter(({ slug }) => cards.has(slug))
      .slice(0, 10)
      .map(({ slug }, i) => {
        const { id, title, jname, poster, episodes } = mapMedia(cards.get(slug));
        return { rank: i + 1, id, title, jname, poster, episodes };
      });
  return { day: ranked(chart?.tops?.today), week: ranked(chart?.tops?.week) };
};

// Same buckets as hianime's home; upstream has no monthly views, so topViewed has no `month`.
export const getAnikageHome = async () => {
  const [{ page, chunks }, airing, airings] = await Promise.all([
    pageData(''),
    browse({ limit: 12, status: 'RELEASING' }),
    readAirings().catch(() => []),
  ]);
  const map = (list) => (list || []).map(mapMedia);
  const trending = map(page.trending);
  // Only the first spotlight title comes with a description.
  const first = page.spotlightItem ? [mapMedia(page.spotlightItem)] : [];
  const rest = trending.filter(({ id, banner }) => banner && id !== first[0]?.id);
  const now = Date.now();
  return {
    spotlight: [...first, ...rest].slice(0, 8).map(toSpotlight),
    trending: toTrending(trending),
    featured: { 'Top Airing': airing.items.map(toCard), 'Most Popular': map(page.popular).slice(0, 12).map(toCard) },
    topViewed: toTopViewed(chunks.find(({ tops }) => tops)),
    sections: {
      'Latest Episode': airings
        .filter(({ airsAt }) => airsAt <= now && airsAt > now - 2 * DAY_MS)
        .reverse()
        .slice(0, 30)
        .map((slot) => toCard({ ...slot, episodes: { sub: slot.episode } })),
      'Top Upcoming': map(page.upcoming).map(toCard),
    },
  };
};
