import { load } from '../../utils/scrapper-deps.js';
import { mapMedia, readValue, sharedGet } from '../_shared.js';
import { toCard, toSpotlight, toTrending } from '../../utils/anime-shape.js';

// Cards of the section with this heading.
const readSection = ($, heading) => {
  const $section = $('h2').filter((_, el) => $(el).text().trim() === heading).closest('section');
  return $section
    .find('a[href^="/anime/"]')
    .get()
    .map((el) => ({
      id: $(el).attr('href').split('/').pop(),
      title: $(el).find('h3').first().text().trim() || null,
      jname: null,
      poster: $(el).find('img').first().attr('src') || null,
      type: $(el).find('span').first().text().trim() || null,
    }));
};

// Same buckets as hianime's home; upstream shows no view counts, so there is no topViewed.
export const getAnimefrenzyHome = async () => {
  const html = await sharedGet('/');
  const $ = load(html);
  const banners = (readValue(html, 'animeList') || []).map(mapMedia);
  return {
    spotlight: banners.filter(({ banner }) => banner).slice(0, 8).map(toSpotlight),
    trending: toTrending(readSection($, 'Trending Anime')),
    featured: { 'Most Popular': readSection($, 'Most Popular').map(toCard) },
    sections: {
      'Latest Episode': readSection($, 'Latest Episodes').map(toCard),
      'Top Upcoming': readSection($, 'Upcoming Anime').map(toCard),
    },
  };
};
