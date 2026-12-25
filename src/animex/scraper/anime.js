import {
  ANIMEX_BASE_URL,
  ANIMEX_PP_BASE_URL,
  CDN_REFERER,
  DEFAULT_UA,
  decodeSvelteKitData,
  graphqlPost,
  kebabize,
  normalizeAnimeId,
} from '../_shared.js';
import { axios } from '../../utils/scrapper-deps.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import {
  airedLabel,
  badRequest,
  notFound,
  plainText,
  premieredLabel,
  statusLabel,
  toArtists,
  toCard,
  toSeasons,
} from '../../utils/anime-shape.js';
import { mapCatalogItem } from './home.js';

// Ids from the animeInfo blob of the SvelteKit page payload. `publicId` is the
// URL-facing id, `animeId` the internal catalog id needed by the pp.animex.one
// player endpoints.
const mapAnimeInfo = (info) =>
  info && {
    animeId: info.slug || null,
    publicId: `${kebabize(info.titleRomaji || info.titleEnglish)}-${info.anilistId ?? ''}`,
  };

// Fetch + decode the anime's SvelteKit payload via the public detail id
// (e.g. "naruto-20") and resolve both the mapped details and the internal
// catalog id (e.g. naruto-oe7a3) required by the pp.animex.one endpoints.
export const fetchAnimeInfo = async (animeId) => {
  const clean = normalizeAnimeId(animeId);
  if (!clean) {
    const err = new Error('animeId path parameter is required (e.g. naruto-20)');
    err.status = 400;
    throw err;
  }

  const url = `${ANIMEX_BASE_URL}/anime/${encodeURIComponent(clean)}/__data.json`;
  let raw;
  try {
    const resp = await axios.get(url, {
      proxy: false,
      timeout: 25000,
      maxRedirects: 5,
      headers: {
        'User-Agent': DEFAULT_UA,
        Accept: 'application/json, */*',
        Referer: CDN_REFERER,
      },
    });
    raw = resp?.data;
  } catch (error) {
    if (error.response) {
      const err = new Error(`Anime not found (${clean})`);
      err.status = 404;
      throw err;
    }
    throw error;
  }

  if (raw?.nodes?.[1]?.type === 'error') {
    const err = new Error(raw.nodes[1].error?.message || `Anime not found (${clean})`);
    err.status = 404;
    throw err;
  }

  const pageData = decodeSvelteKitData(raw?.nodes?.[1]);
  const details = mapAnimeInfo(pageData?.animeInfo);
  if (!details?.animeId) {
    const err = new Error(`Anime not found or its internal id could not be determined (${clean})`);
    err.status = 404;
    throw err;
  }

  return { details, internalId: details.animeId };
};

// Episode list from the player REST api (accepts only the internal id).
export const fetchEpisodes = async (internalId) => {
  if (!internalId) {
    const err = new Error('internal catalog id is required to fetch episodes');
    err.status = 400;
    throw err;
  }

  const { data } = await axios.get(`${ANIMEX_PP_BASE_URL}/rest/api/episodes`, {
    proxy: false,
    timeout: 20000,
    params: { id: internalId },
    headers: {
      'User-Agent': DEFAULT_UA,
      Accept: 'application/json, */*',
      Origin: ANIMEX_BASE_URL,
      Referer: CDN_REFERER,
    },
  });

  if (!Array.isArray(data)) {
    if (data?.error) {
      const err = new Error(data.error);
      err.status = 404;
      throw err;
    }
    return [];
  }

  return data.map((ep) => ({
    episode: ep.number ?? null,
    episodeId: ep.number != null ? String(ep.number) : null,
    title: ep.titles?.en || ep.titles?.['x-jat'] || ep.titles?.ja || null,
  }));
};

const LINKED_FIELDS = `{
  anilistId titleRomaji titleEnglish format coverImage subCount dubCount
  startDateYear startDateMonth startDateDay
}`;

const ANIME_QUERY = `
query AnimeNode($id: String, $anilistId: Int) {
  anime(id: $id, anilistId: $anilistId) {
    id anilistId malId titleRomaji titleEnglish synonyms coverImage description format status
    genres studios season seasonYear duration averageScore subCount dubCount
    startDateYear startDateMonth startDateDay endDateYear endDateMonth endDateDay
    relations ${LINKED_FIELDS}
    seasons ${LINKED_FIELDS}
    recommendations ${LINKED_FIELDS}
  }
}`;

// One title from the site's GraphQL api. The public id ends in the AniList id
// ("naruto-20"); an internal id ("naruto-oe7a3") works too.
const fetchAnimeNode = async (animeId) => {
  const clean = normalizeAnimeId(animeId);
  if (!clean) throw badRequest('animeId path parameter is required (e.g. naruto-20)');
  const anilistId = Number(clean.match(/(?:^|-)(\d+)$/)?.[1]) || null;
  const lookup = async (variables) => (await graphqlPost(ANIME_QUERY, variables))?.data?.anime;
  const node = (anilistId && (await lookup({ anilistId }))) || (await lookup({ id: clean }));
  if (!node) throw notFound(`Anime not found (${clean})`);
  return node;
};

const linkedCards = (list) => (list || []).filter((r) => r.anilistId).map((r) => toCard(mapCatalogItem(r)));

const studiosOf = (node) => (node.studios || []).filter(Boolean);

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale; animex has no MAL score and does not tell producers apart.
export const getAnimexAnimeDetails = async ({ animeId } = {}) => {
  const node = await fetchAnimeNode(animeId);
  const card = mapCatalogItem(node);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: (node.synonyms || []).filter(Boolean).join('; ') || null,
    poster: card.poster,
    description: plainText(node.description),
    type: card.type,
    rating: node.averageScore ? node.averageScore / 10 : null,
    episodes: toCard(card).episodes,
    genres: node.genres || [],
    studios: studiosOf(node),
    premiered: premieredLabel(node.season, node.seasonYear),
    aired: airedLabel(card.startDate, { year: node.endDateYear, month: node.endDateMonth, day: node.endDateDay }),
    status: statusLabel(node.status),
    duration: node.duration ? `${node.duration}m` : null,
    relations: linkedCards(node.relations),
  };
};

export const getAnimexEpisodes = async ({ animeId } = {}) => {
  const node = await fetchAnimeNode(animeId);
  const episodes = await fetchEpisodes(node.id);
  const { id, title } = mapCatalogItem(node);
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// Upstream's `seasons` is the whole franchise; hianime lists only series and movies.
export const getAnimexSeasons = async ({ animeId } = {}) => {
  const node = await fetchAnimeNode(animeId);
  const { id } = mapCatalogItem(node);
  const franchise = [node, ...(node.seasons || [])].filter(
    (entry) => entry.anilistId === node.anilistId || (entry.anilistId && ['TV', 'MOVIE'].includes(entry.format)),
  );
  const entries = franchise.map((entry) => {
    const card = mapCatalogItem(entry);
    const { year, month, day } = card.startDate;
    return { ...card, date: year ? Date.UTC(year, (month || 1) - 1, day || 1) : null };
  });
  return { seasons: toSeasons(entries, id) };
};

export const getAnimexArtists = async ({ animeId } = {}) => toArtists(studiosOf(await fetchAnimeNode(animeId)));

export const getAnimexCharacters = async ({ animeId, limit } = {}) => {
  const node = await fetchAnimeNode(animeId);
  return { id: mapCatalogItem(node).id, ...(await fetchCast({ id: node.anilistId }, limit)) };
};

export const getAnimexArt = async ({ animeId, charactersLimit = 24 } = {}) => {
  const node = await fetchAnimeNode(animeId);
  const { id, title } = mapCatalogItem(node);
  const { artists, company } = toArtists(studiosOf(node));
  const cast = await fetchCast({ id: node.anilistId }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnimexIds = async ({ animeId } = {}) => {
  const node = await fetchAnimeNode(animeId);
  return { id: mapCatalogItem(node).id, ...(await getExternalIds(node)) };
};

export const getAnimexRecommendations = async ({ animeId } = {}) => {
  const node = await fetchAnimeNode(animeId);
  return { id: mapCatalogItem(node).id, recommendations: linkedCards(node.recommendations) };
};
