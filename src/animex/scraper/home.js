import { graphqlPost, infoApiGet, kebabize, sortPresets } from '../_shared.js';
import {
  genreName,
  notFound,
  toCard,
  toPage,
  toSpotlight,
  toTrending,
} from '../../utils/anime-shape.js';

const MAX_PER_PAGE = 30; // upstream rejects a higher limit

const CARD_FIELDS = `{
  id anilistId titleRomaji titleEnglish coverImage bannerImage description format
  subCount dubCount episodeCount startDateYear startDateMonth startDateDay
}`;

// One request for one or more catalog lists: upstream allows 30 requests in a short
// window, then answers 429 for minutes. `lists` maps a name to { sort, filter, limit, offset }; `sort`
// is a key of sortPresets.
const queryCatalogs = async (lists) => {
  const names = Object.keys(lists);
  const params = names.map((n) => `$${n}F: AnimeCatalogFilterInput, $${n}S: [AnimeSortInput!], $${n}L: Int, $${n}O: Int`);
  const fields = names.map(
    (n) => `${n}: catalogAnime(filter: $${n}F, sort: $${n}S, limit: $${n}L, offset: $${n}O) {
      items ${CARD_FIELDS} totalCount hasNextPage
    }`,
  );
  const variables = {};
  for (const [n, { sort, filter = {}, limit, offset = 0 }] of Object.entries(lists)) {
    variables[`${n}F`] = filter;
    variables[`${n}S`] = sortPresets[String(sort).toLowerCase()] || sortPresets.popular;
    variables[`${n}L`] = limit;
    variables[`${n}O`] = offset;
  }
  const payload = await graphqlPost(`query (${params.join(', ')}) { ${fields.join('\n')} }`, variables);
  if (!payload?.data) {
    const err = new Error(`catalogAnime failed: ${payload?.errors?.[0]?.message || 'no data'}`);
    err.status = 502;
    throw err;
  }
  return payload.data;
};

const cardsOf = (catalog) => (catalog?.items || []).map(mapCatalogItem);

// Any anime node of the GraphQL or info api. `id` is the public id
// (e.g. "naruto-20"), or the internal one for the few titles without an AniList id.
export const mapCatalogItem = (item) => ({
  id: item.anilistId ? `${kebabize(item.titleRomaji || item.titleEnglish)}-${item.anilistId}` : item.id || null,
  title: item.titleEnglish || item.titleRomaji || null,
  jname: item.titleRomaji || null,
  poster: item.coverImage?.extraLarge || item.coverImage?.large || null,
  banner: item.bannerImage || null,
  description: item.description || null,
  type: item.format || null,
  episodes: { sub: item.subCount ?? null, dub: item.dubCount ?? null, total: item.episodeCount ?? null },
  startDate: { year: item.startDateYear, month: item.startDateMonth, day: item.startDateDay },
});

export const fetchCatalog = async ({ sort = 'popular', page = 1, perPage = MAX_PER_PAGE, filter } = {}) => {
  const currentPage = toPage(page);
  const limit = Math.min(MAX_PER_PAGE, toPage(perPage));
  const { list } = await queryCatalogs({ list: { sort, filter, limit, offset: (currentPage - 1) * limit } });
  return {
    results: cardsOf(list),
    pagination: {
      currentPage,
      hasNextPage: Boolean(list.hasNextPage),
      // Upstream's own totalPages is always 1.
      totalPages: Math.max(1, Math.ceil((list.totalCount || 0) / limit)),
    },
  };
};

const getAnimexCatalog = async (options) => {
  const { results, pagination } = await fetchCatalog(options);
  return { results: results.map(toCard), pagination };
};

const AIRING = { statusIn: ['RELEASING'] };
const UPCOMING = { statusIn: ['NOT_YET_RELEASED'] };
const TV = { formatIn: ['TV'] };

const CATEGORIES = new Map([
  ['az-list', { sort: 'title' }],
  ['most-popular', {}],
  ['most-favorite', { sort: 'favourites' }],
  ['recently-added', { sort: 'latest' }],
  ['top-airing', { filter: AIRING }],
  ['upcoming', { filter: UPCOMING }],
  ['tv', { filter: TV }],
  ['movie', { filter: { formatIn: ['MOVIE'] } }],
  ['ova', { filter: { formatIn: ['OVA'] } }],
  ['ona', { filter: { formatIn: ['ONA'] } }],
  ['special', { filter: { formatIn: ['SPECIAL'] } }],
  // Rankings, with hianime's score bands (AniList's average is out of 100, both ends included).
  ['top-rated', { filter: { averageScoreMin: 85 } }],
  ['overrated', { filter: { averageScoreMin: 55, averageScoreMax: 64 } }],
  // The popularity cap leaves out the well-known titles at the top of the band.
  ['underrated', { filter: { ...TV, averageScoreMin: 75, averageScoreMax: 84, popularityMax: 60000 } }],
  ['worst-rated', { filter: { ...TV, averageScoreMin: 1, averageScoreMax: 54 } }],
  ['classics', { filter: { ...TV, averageScoreMin: 75, seasonYearMax: 2005 } }],
  ['most-watched', {}],
]);

export const getAnimexBrowse = async ({ category, page } = {}) => {
  const options = CATEGORIES.get(category);
  if (!options) throw notFound(`Unknown category "${category}". Use one of: ${[...CATEGORIES.keys()].join(', ')}`);
  return getAnimexCatalog({ ...options, page });
};

const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha', 'Music',
  'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
];

export const getAnimexGenre = async ({ genre, page } = {}) =>
  getAnimexCatalog({ filter: { genres: [genreName(genre, GENRES)] }, page });

// Lists for the schedule: what airs now, what is announced, and the titles in `ids` (at most 30).
export const fetchScheduleLists = async (ids) => {
  const { airing, upcoming, calendar } = await queryCatalogs({
    airing: { filter: AIRING, limit: 20 },
    upcoming: { filter: UPCOMING, limit: 15 },
    calendar: { filter: { ids }, limit: MAX_PER_PAGE },
  });
  return { airing: cardsOf(airing), upcoming: cardsOf(upcoming), calendar: cardsOf(calendar) };
};

// Same buckets as hianime's home; animex has no day/week/month ranking, so no topViewed.
export const getAnimexHomePage = async () => {
  const limit = 12;
  const [lists, recent] = await Promise.all([
    queryCatalogs({
      trending: { sort: 'trending', limit },
      popular: { limit },
      favorite: { sort: 'favourites', limit },
      added: { sort: 'latest', limit },
      airing: { filter: AIRING, limit },
      upcoming: { filter: UPCOMING, limit },
    }),
    infoApiGet('/api/recent?page=1').catch(() => null),
  ]);
  const [trending, popular, favorite, added, airing, upcoming] = [
    lists.trending, lists.popular, lists.favorite, lists.added, lists.airing, lists.upcoming,
  ].map(cardsOf);

  return {
    spotlight: trending.slice(0, 6).map(toSpotlight),
    trending: toTrending(trending),
    featured: {
      'Top Airing': airing.map(toCard),
      'Most Popular': popular.map(toCard),
      'Most Favorite': favorite.map(toCard),
    },
    sections: {
      // One row per aired episode; it only tells whether that episode is out as sub or dub.
      'Latest Episode': (recent?.results || []).map((r) =>
        toCard({
          ...mapCatalogItem(r),
          episodes: { sub: r.isSub ? r.episode : null, dub: r.isDub ? r.episode : null },
        }),
      ),
      'Recently Added': added.map(toCard),
      'Top Upcoming': upcoming.map(toCard),
    },
  };
};
