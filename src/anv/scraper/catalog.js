import { catalog, mapMedia, httpError } from '../_shared.js';
import { getAnikotoRecommendations } from '../../anikoto/scraper/anime.js';
import { getAnikotoSeasons } from '../../anikoto/scraper/seasons.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import {
  buildWeek,
  genreName,
  notFound,
  plainText,
  premieredLabel,
  statusLabel,
  toArtists,
  toCard,
  toPage,
  toScheduleRow,
  toSpotlight,
  toTrending,
} from '../../utils/anime-shape.js';
import { createReadOnce, rankingPage, readPages } from '../../utils/rankings.js';

const PER_PAGE = 30;
const MAX_PER_PAGE = 50;

const readPage = async (operation, variables) => {
  const page = (await catalog(operation, variables)).Page;
  const { currentPage = variables.page, hasNextPage = false, lastPage = 1 } = page?.pageInfo || {};
  return {
    items: (page?.media || []).map(mapMedia),
    pagination: { currentPage, hasNextPage, totalPages: lastPage },
  };
};

const browse = ({ page = 1, perPage = PER_PAGE, ...filters } = {}) =>
  readPage('BrowseAnime', { page: toPage(page), perPage, sort: ['POPULARITY_DESC'], ...filters });

const listing = async (options) => {
  const { items, pagination } = await browse(options);
  return { results: items.map(toCard), pagination };
};

export const getAnvSearch = async ({ q, page = 1 }) => {
  const { items, pagination } = await readPage('SearchAnime', { search: q, page, perPage: 20 });
  // The frontend also matches on `episodes` with the total.
  return { results: items.map((item) => ({ ...toCard(item), episodes: item.episodes })), pagination };
};

export const getAnvSearchSuggestion = async ({ q }) => {
  const { items } = await readPage('SearchAnime', { search: q, page: 1, perPage: 10 });
  return { suggestions: items.map(toCard) };
};

const toEntries = ({ items }) =>
  items.map((item) => ({ card: toCard(item), score: item.score ?? 0, year: item.year }));
const readPopular = (filters, pages) =>
  readPages(async (page) => toEntries(await browse({ ...filters, page, perPage: MAX_PER_PAGE })), 1, pages);

const popular = () => readPopular({}, 12);
const popularTv = () => readPopular({ format: 'TV' }, 30);

// Unscored titles come last in the score sort, so find the last page that still
// shows a score and read the pages up to it.
const lowestScoredTv = async () => {
  const readScored = (page) => browse({ format: 'TV', sort: ['SCORE_DESC'], page, perPage: MAX_PER_PAGE });
  let lo = 1;
  let hi = (await readScored(1)).pagination.totalPages;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if ((await readScored(mid)).items.some(({ score }) => score > 0)) lo = mid;
    else hi = mid - 1;
  }
  const entries = await readPages(async (page) => toEntries(await readScored(page)), Math.max(1, lo - 4), lo);
  return entries.reverse();
};

const CATEGORIES = new Map([
  ['az-list', { sort: ['TITLE_ENGLISH', 'TITLE_ROMAJI'] }],
  ['most-popular', {}],
  ['top-airing', { status: 'RELEASING' }],
  ['upcoming', { status: 'NOT_YET_RELEASED' }],
  ['tv', { format: 'TV' }],
  ['movie', { format: 'MOVIE' }],
  ['ova', { format: 'OVA' }],
  ['ona', { format: 'ONA' }],
  ['special', { format: 'SPECIAL' }],
  ['most-watched', {}],
]);

// Upstream cannot filter by score, and its score sort puts new titles with few
// votes first, so these are cut by the score on each card (out of 100) from the
// 600 most popular titles, the 1,500 most popular series or the lowest-scored ones.
const RANKINGS = new Map([
  ['top-rated', { read: popular, keep: ({ score }) => score >= 85 }],
  ['overrated', { read: popular, keep: ({ score }) => score >= 55 && score < 65 }],
  ['underrated', { read: popularTv, keep: ({ score }, i) => i >= 600 && score >= 75 && score < 85 }],
  ['worst-rated', { read: lowestScoredTv, keep: ({ score }) => score > 0 && score < 55 }],
  ['classics', { read: popularTv, keep: ({ score, year }) => score >= 75 && year && year <= 2005 }],
]);

const readOnce = createReadOnce();

export const getAnvBrowse = async ({ category, page } = {}) => {
  const ranking = RANKINGS.get(category);
  if (ranking) {
    // `keep` takes the rank in the list that was read, so filter before paging.
    return rankingPage((await readOnce(ranking.read)).filter(ranking.keep), toPage(page));
  }
  const filters = CATEGORIES.get(category);
  if (!filters) {
    const known = [...CATEGORIES.keys(), ...RANKINGS.keys()].join(', ');
    throw notFound(`Unknown category "${category}". Use one of: ${known}`);
  }
  return listing({ page, ...filters });
};

const readGenres = async () => ((await catalog('CatalogFilters')).genres || []).map(({ name }) => name);

export const getAnvGenre = async ({ genre, page } = {}) =>
  listing({ page, genres: [genreName(genre, await readOnce(readGenres))] });

// Episodes that air between two times (ms), oldest first.
const readAirings = async (from, to) => {
  const perPage = 100;
  const slots = [];
  for (let page = 1; page <= 10; page++) {
    const range = { start: Math.floor(from / 1000), end: Math.floor(to / 1000) };
    const found = (await catalog('AiringSchedule', { ...range, page, perPage })).Page?.airingSchedules || [];
    slots.push(...found.filter(({ media }) => media).map(({ media, airingAt, episode }) => ({
      ...mapMedia(media),
      airsAt: airingAt * 1000,
      episode,
    })));
    if (found.length < perPage) break;
  }
  return slots.sort((a, b) => a.airsAt - b.airsAt);
};

const DAY_MS = 86_400_000;

// Same shape as hianime /schedule: the next 7 days (UTC), listed Monday first.
// anv has no premiere dates, so airing/upcoming have none.
export const getAnvSchedule = async () => {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  const [slots, airingList, upcomingList] = await Promise.all([
    readAirings(today, today + 7 * DAY_MS),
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

// Same buckets as hianime's home; anv has no day/week/month ranking, so no topViewed.
export const getAnvHome = async () => {
  const [home, airing, mostPopular, upcoming, aired] = await Promise.all([
    catalog('HomeAnime'),
    browse({ perPage: 12, status: 'RELEASING' }),
    browse({ perPage: 12 }),
    browse({ perPage: 12, status: 'NOT_YET_RELEASED' }),
    readAirings(Date.now() - 2 * DAY_MS, Date.now()).catch(() => []),
  ]);
  const section = (name) => (home[name]?.media || []).map(mapMedia);
  return {
    spotlight: section('hero').map(toSpotlight),
    trending: toTrending(section('trending')),
    featured: { 'Top Airing': airing.items.map(toCard), 'Most Popular': mostPopular.items.map(toCard) },
    sections: {
      'Latest Episode': aired
        .reverse()
        .slice(0, 30)
        .map((slot) => toCard({ ...slot, episodes: { sub: slot.episode } })),
      'Top Upcoming': upcoming.items.map(toCard),
    },
  };
};

// Also gives the stream resolver the ids it needs (anvId, malId).
export const getAnvAnime = async (slug) => {
  const media = (await catalog('AnimeDetail', { slug }))?.Media;
  if (!media) throw httpError(`anime "${slug}" not found on anv`, 404);
  return { ...mapMedia(media), media };
};

const studiosOf = (media) => (media.studios?.nodes || []).map(({ name }) => name).filter(Boolean);

// Same keys/order as hianime /anime/:animeId. `rating` is the average score on
// hianime's 10-point scale; anv has no producers, air dates or relations.
export const getAnvDetails = async ({ animeId }) => {
  const { media, ...anime } = await getAnvAnime(animeId);
  return {
    id: anime.id,
    title: anime.title,
    jname: anime.jname,
    alias: [...new Set(media.synonyms || [])].join('; ') || null,
    poster: anime.poster,
    description: plainText(anime.description),
    type: anime.type,
    rating: anime.score ? anime.score / 10 : null,
    episodes: toCard(anime).episodes,
    genres: media.genres || [],
    studios: studiosOf(media),
    premiered: premieredLabel(media.season, anime.year),
    status: statusLabel(media.status),
    duration: media.duration ? `${media.duration}m` : null,
  };
};

export const getAnvEpisodes = async ({ animeId }) => {
  const { id, title, media } = await getAnvAnime(animeId);
  // streamingEpisodes is ordered ep 1..N; anv's own /api/episode takes the number.
  const episodes = (media.streamingEpisodes || []).map((e, i) => {
    // "Episode 1 — Enter: Naruto Uzumaki!"; unnamed ones are "Episode 1 — Episode 1".
    const name = (e.title || '').replace(/^Episode\s+[\d.]+\s*(?:—\s*|$)/i, '');
    return { episode: i + 1, episodeId: String(i + 1), title: /^(?:Episode\s+[\d.]+)?$/i.test(name) ? null : name };
  });
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// anv has no franchise data, but it uses anikoto's slugs as ids.
export const getAnvSeasons = async ({ animeId }) => getAnikotoSeasons({ animeId: (await getAnvAnime(animeId)).id });

export const getAnvArtists = async ({ animeId }) => toArtists(studiosOf((await getAnvAnime(animeId)).media));

export const getAnvCharacters = async ({ animeId, limit }) => {
  const { id, malId } = await getAnvAnime(animeId);
  return { id, ...(await fetchCast({ idMal: malId }, limit)) };
};

export const getAnvArt = async ({ animeId, charactersLimit = 24 }) => {
  const { id, title, malId, media } = await getAnvAnime(animeId);
  const { artists, company } = toArtists(studiosOf(media));
  const cast = await fetchCast({ idMal: malId }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnvIds = async ({ animeId }) => {
  const { id, malId } = await getAnvAnime(animeId);
  return { id, ...(await getExternalIds({ malId })) };
};

// anv's own recommendations are random titles, so use anikoto's (same ids).
export const getAnvRecommendations = async ({ animeId }) =>
  getAnikotoRecommendations({ animeId: (await getAnvAnime(animeId)).id });
