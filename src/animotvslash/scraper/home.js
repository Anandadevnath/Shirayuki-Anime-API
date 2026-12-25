import { animeSlug, pageGet } from '../_shared.js';
import { toCard, toTrending } from '../../utils/anime-shape.js';
import { fetchListing } from './search.js';

const backgroundOf = ($el) => $el.attr('style')?.match(/url\(['"]?([^'")]+)/)?.[1] ?? null;

const readSpotlight = ($) =>
  $('.ah-link')
    .get()
    .map((el) => {
      const $slide = $(el).parent();
      const chips = $slide.find('.ah-chips > span').not('[class]').map((_, chip) => $(chip).text().trim()).get();
      return {
        id: animeSlug($(el).attr('href')),
        title: $slide.find('h2 a').first().text().trim() || null,
        jname: null,
        poster: null,
        type: chips[0] || null,
        episodes: { sub: null, dub: null },
        banner: backgroundOf($slide.find('.ah-bg').first()),
        description: $slide.find('.ah-syn').first().text().trim() || null,
      };
    })
    .filter(({ id }) => id);

// The sidebar's "Most Popular" lists. There is no daily one.
const readTopViewed = ($, list) =>
  $(`.wpop-${list} li`)
    .get()
    .map((el) => {
      const $link = $(el).find('a.series').filter((_, a) => $(a).text().trim()).first();
      return {
        id: animeSlug($link.attr('href')),
        title: $link.text().trim(),
        poster: $(el).find('img').first().attr('src') || backgroundOf($(el).find('.apop-bg').first()),
      };
    })
    .filter(({ id }) => id)
    .slice(0, 10)
    .map((item, i) => ({ rank: i + 1, ...item }));

const listOf = async (query) => (await fetchListing('/anime/', 1, query)).items;

// Same buckets as hianime's home. The home page's own "latest" cards link to
// episodes without naming the anime, so that list comes from the update order.
export const getAnimotvslashHome = async () => {
  const [$, popular, airing, latest, upcoming] = await Promise.all([
    pageGet('/'),
    listOf('order=popular'),
    listOf('status=ongoing&order=popular'),
    listOf('order=update'),
    listOf('status=upcoming&order=popular'),
  ]);
  return {
    spotlight: readSpotlight($),
    trending: toTrending(popular.slice(0, 10)),
    featured: { 'Top Airing': airing.slice(0, 12).map(toCard), 'Most Popular': popular.slice(0, 12).map(toCard) },
    topViewed: { week: readTopViewed($, 'weekly'), month: readTopViewed($, 'monthly') },
    sections: {
      'Latest Episode': latest.slice(0, 30).map(toCard),
      'Top Upcoming': upcoming.slice(0, 20).map(toCard),
    },
  };
};
