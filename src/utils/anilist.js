import { axios } from './scrapper-deps.js';

const ANILIST_URL = 'https://graphql.anilist.co';
const PAGE_SIZE = 25; // AniList's maximum
// shortcut: at most 100 characters, raise it if a client needs a longer cast (AniList limits requests per minute).
const MAX_PAGES = 4;

const QUERY = `query ($id: Int, $idMal: Int, $page: Int) {
  Media(id: $id, idMal: $idMal, type: ANIME) {
    characters(sort: [ROLE, RELEVANCE, ID], page: $page, perPage: ${PAGE_SIZE}) {
      pageInfo { hasNextPage }
      edges {
        role
        node { id name { full } image { large } }
        voiceActors(language: JAPANESE) { id name { full } image { large } languageV2 }
      }
    }
  }
}`;

const toPerson = ({ id, name, image }) => ({ id: String(id), name: name?.full ?? null, poster: image?.large ?? null });

const toCharacter = ({ role, node, voiceActors }) => {
  const actor = voiceActors?.[0];
  return {
    ...toPerson(node),
    role: role ? role[0] + role.slice(1).toLowerCase() : null,
    ...(actor && { voiceActor: { ...toPerson(actor), language: actor.languageV2 } }),
  };
};

// Cast in the shape of hianime /anime/:animeId/characters. `ids` is { id } (AniList) or { idMal }.
export const fetchCast = async (ids, limit) => {
  if (!ids.id && !ids.idMal) return { total: 0, characters: [] };
  const wanted = Math.min(Number(limit) >= 1 ? Math.floor(Number(limit)) : Infinity, MAX_PAGES * PAGE_SIZE);
  const characters = [];
  let hasNextPage = true;
  for (let page = 1; hasNextPage && characters.length < wanted; page++) {
    const { data } = await axios.post(
      ANILIST_URL,
      { query: QUERY, variables: { ...ids, page } },
      // AniList answers 404 for an id it does not know.
      { proxy: false, timeout: 15000, validateStatus: (status) => status === 200 || status === 404 },
    );
    const cast = data?.data?.Media?.characters;
    if (!cast) {
      hasNextPage = false;
      break;
    }
    characters.push(...cast.edges.map(toCharacter));
    hasNextPage = cast.pageInfo.hasNextPage;
  }
  // AniList's own total is only an estimate, so give one only when the whole cast was read.
  return { total: hasNextPage ? null : characters.length, characters: characters.slice(0, wanted) };
};

const RECOMMENDATIONS_QUERY = `query ($idMal: Int) {
  Media(idMal: $idMal, type: ANIME) {
    recommendations(sort: RATING_DESC, perPage: ${PAGE_SIZE}) {
      nodes { rating mediaRecommendation { type format title { english romaji } } }
    }
  }
}`;

// Titles that AniList users recommend for an anime, best rated first.
export const fetchRecommendedTitles = async (idMal) => {
  const { data } = await axios.post(
    ANILIST_URL,
    { query: RECOMMENDATIONS_QUERY, variables: { idMal } },
    { proxy: false, timeout: 15000, validateStatus: (status) => status === 200 || status === 404 },
  );
  return (data?.data?.Media?.recommendations?.nodes || [])
    .filter(({ rating, mediaRecommendation: media }) => rating > 0 && media?.type === 'ANIME')
    .map(({ mediaRecommendation: { format, title } }) => ({ title: title.english || title.romaji, jname: title.romaji, type: format }));
};

const TITLE_QUERY = `query ($id: Int) {
  Media(id: $id, type: ANIME) { idMal format episodes synonyms title { english romaji } }
}`;

// The names of an AniList title, for finding it on a provider.
export const fetchTitle = async (id) => {
  const { data } = await axios.post(
    ANILIST_URL,
    { query: TITLE_QUERY, variables: { id } },
    { proxy: false, timeout: 8000, validateStatus: (status) => status === 200 || status === 404 },
  );
  const media = data?.data?.Media;
  if (!media) throw Object.assign(new Error(`Unknown AniList id ${id}`), { status: 404, fatal: true });
  return {
    title: media.title.english || media.title.romaji,
    jname: media.title.romaji,
    aliases: media.synonyms,
    type: media.format,
    episodes: { total: media.episodes },
    anilistId: id,
    malId: media.idMal,
  };
};
