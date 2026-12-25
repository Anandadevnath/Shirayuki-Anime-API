import { apiGet, mapMedia, parseDate } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { airedLabel, badRequest, plainText, premieredLabel, toArtists, toCard, toSeasons } from '../../utils/anime-shape.js';

const EPISODES_PER_PAGE = 50; // upstream cuts a higher value down to this

const parseId = (animeId) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(animeId || ''))) throw badRequest('animeId must be an anime.nexus id (a UUID)');
  return animeId;
};

export const fetchAnime = async (animeId) =>
  (await apiGet('/details', { id: parseId(animeId), includes: ['poster', 'genres', 'studios'] })).data;

// [{ ...card, relation }]
const fetchRelated = async (animeId) =>
  ((await apiGet('/details/related', { id: parseId(animeId) })).data || []).flatMap(({ type, items }) =>
    (items || []).map((m) => ({ ...mapMedia(m), relation: type })),
  );

const studiosOf = ({ studios }) => (studios || []).map(({ name }) => name);

// Same keys/order as hianime /anime/:animeId.
export const getNexusDetails = async ({ animeId }) => {
  const [anime, related] = await Promise.all([fetchAnime(animeId), fetchRelated(animeId)]);
  const card = mapMedia(anime);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: anime.average?.score || null,
    // Upstream does not count the dubbed episodes.
    episodes: { sub: anime.episode_count_current || null, dub: null },
    genres: (anime.genres || []).map(({ name }) => name),
    studios: studiosOf(anime),
    premiered: premieredLabel(anime.premiered, card.startDate?.year),
    aired: airedLabel(card.startDate, parseDate(anime.end_date)),
    status: anime.status || null,
    relations: related.map(toCard),
  };
};

export const fetchEpisodePage = (animeId, page) =>
  apiGet('/details/episodes', { id: parseId(animeId), page, perPage: EPISODES_PER_PAGE, order: 'asc' });

export const getNexusEpisodes = async ({ animeId }) => {
  const [anime, first] = await Promise.all([fetchAnime(animeId), fetchEpisodePage(animeId, 1)]);
  const list = [...first.data];
  // One at a time: a long show has over 20 pages.
  for (let page = 2; page <= (first.meta?.last_page || 1); page++) list.push(...(await fetchEpisodePage(animeId, page)).data);
  const episodes = list.map(({ number, title }) => ({
    episode: number,
    episodeId: String(number),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+[\d.]+$/i.test(title || '') ? null : title || null,
  }));
  return { id: anime.id, title: anime.name, totalEpisodes: episodes.length, episodes };
};

// The related series and movies in release order, plus the title itself.
export const getNexusSeasons = async ({ animeId }) => {
  const [anime, related] = await Promise.all([fetchAnime(animeId), fetchRelated(animeId)]);
  const self = mapMedia(anime);
  const entries = [...related.filter(({ type, relation }) => /^(tv|movie)$/i.test(type) && relation !== 'Other'), self];
  return {
    seasons: toSeasons(
      entries.map((entry) => ({
        ...entry,
        date: entry.startDate ? entry.startDate.year * 10000 + entry.startDate.month * 100 + entry.startDate.day : null,
      })),
      self.id,
    ),
  };
};

const castOf = ({ anilist_id: id, mal_id: idMal }, limit) => fetchCast(id ? { id } : { idMal }, limit);

export const getNexusCharacters = async ({ animeId, limit }) => {
  const anime = await fetchAnime(animeId);
  return { id: anime.id, ...(await castOf(anime, limit)) };
};

export const getNexusArt = async ({ animeId, charactersLimit = 24 }) => {
  const anime = await fetchAnime(animeId);
  const { artists, company } = toArtists(studiosOf(anime));
  const cast = await castOf(anime, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return {
    anime: { id: anime.id, title: anime.name },
    artists,
    characters: cast.characters,
    charactersTotal: cast.total,
    company,
  };
};

export const getNexusIds = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  return { id: anime.id, ...(await getExternalIds({ malId: anime.mal_id, anilistId: anime.anilist_id })) };
};
