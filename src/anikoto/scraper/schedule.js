import { load } from '../../utils/scrapper-deps.js';
import { fragmentGet } from '../_shared.js';
import { getAnikotoHomePage } from './home.js';
import { fetchListing } from './search.js';

const DAY_MS = 86_400_000;
const weekdayOf = (ms) => new Date(ms).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

// Episodes that air on one UTC day (`day` is its midnight in ms).
const fetchDay = async (day) => {
  const $ = load(await fragmentGet(`/ajax/schedule/page/date?tz=0&time=${day / 1000}`));
  const items = new Map();
  $('.sc-grp').each((_, group) => {
    const airing = Number($(group).attr('data-airing'));
    $(group).find('a.sc-card').each((__, el) => {
      const card = $(el);
      const id = card.attr('href')?.match(/\/watch\/([^/?#]+)/)?.[1];
      if (!id || items.has(id)) return;
      items.set(id, {
        id,
        title: card.find('.d-title').text().trim() || null,
        poster: card.find('img').attr('src') || null,
        airTime: airing ? new Date(airing * 1000).toISOString().slice(11, 16) : null,
        episodeNumber: card.find('.sc-ep').text().trim() || null,
        premiereDate: new Date(day).toISOString().slice(0, 10),
        weekday: weekdayOf(day),
      });
    });
  });
  return [...items.values()];
};

const toRow = ({ id, title, poster, type }) => ({ id, title, poster, type });

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
// Series premiere dates would take a request per title, so airing/upcoming have none.
export const getAnikotoSchedule = async () => {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  const [days, airingList, home] = await Promise.all([
    Promise.all(Array.from({ length: 7 }, (_, i) => fetchDay(today + i * DAY_MS))),
    fetchListing('/filter?status[]=currently-airing&sort=most-viewed'),
    getAnikotoHomePage(),
  ]);
  // A week is never empty, so this is a bad answer that must not be cached.
  if (!days.some((items) => items.length)) throw new Error('anikoto returned an empty schedule');

  const upcomingList = home.sections['Top Upcoming'];
  const types = new Map([...airingList.results, ...upcomingList].map(({ id, type }) => [id, type]));
  const mondayFirst = (items) => (new Date(items[0].premiereDate).getUTCDay() + 6) % 7;
  const week = days
    .filter((items) => items.length)
    .sort((a, b) => mondayFirst(a) - mondayFirst(b))
    .map((items) => ({
      day: items[0].weekday,
      items: items.map((item) => ({ ...item, type: types.get(item.id) ?? null })),
    }));

  const airing = airingList.results.slice(0, 20).map(toRow);
  const upcoming = upcomingList.slice(0, 15).map(toRow);
  return {
    updatedAt: new Date().toISOString(),
    counted: { airing: airing.length, upcoming: upcoming.length },
    week,
    airing,
    upcoming,
  };
};
