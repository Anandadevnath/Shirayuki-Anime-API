import { apiGet, mapAnimeCard } from '../_shared.js';
import { toCard, toSpotlight, toTrending } from '../../utils/anime-shape.js';
import { searchCards } from './search.js';

// Same buckets as hianime's home; reanime has no day/week/month ranking, so no topViewed.
export const getReanimeHomePage = async () => {
  const [data, airing, popular] = await Promise.all([
    apiGet('/home'),
    searchCards({ perPage: 12, filters: { status: 'RELEASING' } }),
    searchCards({ perPage: 12 }),
  ]);
  const map = (list) => (Array.isArray(list) ? list.map(mapAnimeCard) : []);
  const trending = map(data?.trending);

  return {
    spotlight: trending.slice(0, 8).map(toSpotlight),
    trending: toTrending(trending),
    featured: { 'Top Airing': airing.cards.map(toCard), 'Most Popular': popular.cards.map(toCard) },
    sections: {
      'Latest Episode': map(data?.latest_aired).map(toCard),
      'Recently Added': map(data?.new_on_site).map(toCard),
      'Top Upcoming': map(data?.upcoming).map(toCard),
    },
  };
};
