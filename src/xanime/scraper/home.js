import { absolute, pageGet, titleId } from '../_shared.js';
import { buildWeek, toCard, toScheduleRow } from '../../utils/anime-shape.js';
import { browse } from './search.js';

// Same buckets as hianime's home, without the ones that the site does not have
// (spotlight, trending, upcoming, view charts).
export const getXanimeHome = async () => {
  const [popular, airing, latest] = await Promise.all([
    browse({ sortby: 'field_score' }),
    browse({ status: 'currently_airing', sortby: 'field_score' }),
    browse({ sortby: 'field_create' }), // what the site's own "Latest Updates" shows
  ]);
  return {
    spotlight: [],
    trending: [],
    featured: {
      'Top Airing': airing.items.slice(0, 12).map(toCard),
      'Most Popular': popular.items.slice(0, 12).map(toCard),
    },
    sections: { 'Latest Episode': latest.items.map(toCard) },
  };
};

// A calendar page shows one day but carries its whole week in Qwik's page state: a flat list
// where objects name their values by index in base 36.
const readAirings = ($) => {
  const { objs } = JSON.parse($('script[type="qwik/json"]').first().text());
  const valueOf = (ref) => (typeof ref === 'string' ? objs[Number.parseInt(ref, 36)] : ref);
  return objs
    .filter((obj) => obj?.airAt && obj.anime)
    .map((obj) => {
      const anime = valueOf(obj.anime);
      return {
        id: titleId(valueOf(anime?.path)),
        title: valueOf(obj.title),
        poster: absolute(valueOf(obj.poster)),
        type: null,
        airsAt: Date.parse(valueOf(obj.airAt)),
        episode: valueOf(obj.episode),
      };
    });
};

export const getXanimeSchedule = async () => {
  const thisWeek = await pageGet('/calendar');
  // The next 7 days run into the following Monday-to-Sunday week.
  const nextHref = thisWeek('a[aria-label="Next week"]').attr('href');
  const nextWeek = nextHref ? await pageGet(nextHref) : null;
  const airingList = await browse({ status: 'currently_airing', sortby: 'field_score' });
  const airing = airingList.items.slice(0, 20).map(toScheduleRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: 0 },
    week: buildWeek([thisWeek, nextWeek].filter(Boolean).flatMap(readAirings)),
    airing,
    upcoming: [],
  };
};
