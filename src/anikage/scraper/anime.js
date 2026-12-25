import { apiGet, mapMedia, sharedGet } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import {
  notFound,
  plainText,
  premieredLabel,
  statusLabel,
  toArtists,
  toCard,
  toSeasons,
} from '../../utils/anime-shape.js';

// Ids are case-sensitive.
export const animePath = (animeId) => `/${encodeURIComponent(animeId)}`;

export const fetchAnikageAnime = async (animeId) => {
  const { anime } = await sharedGet(animePath(animeId));
  if (!anime) throw notFound(`Anime "${animeId}" not found on anikage`);
  return anime;
};

const artistsOf = ({ studios }) => {
  const names = (isStudio) => (studios || []).filter((s) => s.isAnimationStudio === isStudio).map(({ name }) => name);
  const main = [...new Set(names(true))];
  return { studios: main, producers: [...new Set(names(false))].filter((name) => !main.includes(name)) };
};

const toCards = (list) => (list || []).filter(({ slug }) => slug).map((item) => toCard(mapMedia(item)));

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale.
export const getAnikageDetails = async ({ animeId }) => {
  const anime = await fetchAnikageAnime(animeId);
  const card = mapMedia(anime);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: (anime.synonyms || []).join('; ') || null,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: card.score ? card.score / 10 : null,
    episodes: card.episodes,
    genres: anime.genres || [],
    ...artistsOf(anime),
    premiered: premieredLabel(anime.season, anime.year),
    aired: anime.startDate ? `${anime.startDate} to ${anime.endDate || '?'}` : null,
    status: statusLabel(anime.status),
    duration: anime.duration ? `${anime.duration}m` : null,
    malScore: anime.malScore || null,
    relations: toCards(anime.relations),
  };
};

export const getAnikageEpisodes = async ({ animeId }) => {
  const [anime, list] = await Promise.all([fetchAnikageAnime(animeId), apiGet(`${animePath(animeId)}/episodes`)]);
  const { id, title } = mapMedia(anime);
  const episodes = list.map(({ number, title: name }) => ({
    episode: number,
    episodeId: String(number),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+[\d.]+$/i.test(name || '') ? null : name || null,
  }));
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// The series and movies in upstream's watch order, plus the title itself.
export const getAnikageSeasons = async ({ animeId }) => {
  const anime = await fetchAnikageAnime(animeId);
  const self = mapMedia(anime);
  const order = (anime.watchOrder || [])
    .map((entry) => ({
      id: entry.slug,
      title: entry.englishTitle || entry.title,
      poster: entry.image,
      type: entry.type?.toUpperCase(),
    }))
    .filter(({ id, type }) => id === self.id || type === 'TV' || type === 'MOVIE')
    // This entry has the episode counts, which the watch order lacks.
    .map((entry) => (entry.id === self.id ? self : entry));
  if (!order.includes(self)) order.push(self);
  // Several entries have no date, so keep upstream's order.
  return { seasons: toSeasons(order.map((entry, date) => ({ ...entry, date })), self.id) };
};

export const getAnikageCharacters = async ({ animeId, limit }) => {
  const { slug, anilistId } = await fetchAnikageAnime(animeId);
  // Upstream's own list stops at 20 characters.
  return { id: slug, ...(await fetchCast({ id: anilistId }, limit)) };
};

export const getAnikageArtists = async ({ animeId }) => {
  const { studios, producers } = artistsOf(await fetchAnikageAnime(animeId));
  return toArtists(studios, producers);
};

export const getAnikageArt = async ({ animeId, charactersLimit = 24 }) => {
  const anime = await fetchAnikageAnime(animeId);
  const { id, title } = mapMedia(anime);
  const { studios, producers } = artistsOf(anime);
  const { artists, company } = toArtists(studios, producers);
  const cast = await fetchCast({ id: anime.anilistId }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnikageIds = async ({ animeId }) => {
  const { slug, malId, anilistId, trackers } = await fetchAnikageAnime(animeId);
  const ids = await getExternalIds({ malId, anilistId });
  return {
    id: slug,
    ...ids,
    kitsuId: trackers?.kitsuId ?? ids.kitsuId,
    tmdbId: trackers?.tmdbId ?? ids.tmdbId,
    imdbId: trackers?.imdbId ?? ids.imdbId,
  };
};

export const getAnikageRecommendations = async ({ animeId }) => {
  const { slug, recommendations } = await fetchAnikageAnime(animeId);
  return { id: slug, recommendations: toCards(recommendations) };
};
