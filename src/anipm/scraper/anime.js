import { apiGet, mapMedia } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import {
  airedLabel,
  plainText,
  premieredLabel,
  statusLabel,
  toArtists,
  toCard,
  toSeasons,
} from '../../utils/anime-shape.js';

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // animeId -> promise

// One answer holds everything of a title, so requests for it share it. A failure is not kept.
export const fetchAnime = (animeId) => {
  if (!shared.has(animeId)) {
    const request = apiGet(`/series/${encodeURIComponent(animeId)}`, { routes: 'e4' });
    shared.set(animeId, request);
    request.then(
      () => setTimeout(() => shared.delete(animeId), SHARED_TTL_MS).unref(),
      () => shared.delete(animeId),
    );
  }
  return shared.get(animeId);
};

const relationsOf = ({ relations }) =>
  (relations || []).filter(({ routeId }) => routeId).map((m) => ({ ...mapMedia(m), relation: m.relation }));

// Same keys/order as hianime /anime/:animeId. `score` is MyAnimeList's.
export const getAnipmDetails = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  const card = mapMedia(anime);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: anime.native || null,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: anime.score || null,
    episodes: { sub: card.episodes.sub, dub: card.episodes.dub },
    genres: anime.genres || [],
    studios: anime.studios || [],
    premiered: premieredLabel(anime.season, anime.year),
    aired: airedLabel(anime.startDate, null, /^finished/i.test(anime.status || '')),
    status: anime.status === 'Finished' ? 'Finished Airing' : statusLabel(anime.status),
    duration: String(anime.duration || '').replace(/ ?min$|$/, 'm').replace(/^m$/, '') || null,
    relations: relationsOf(anime).map(toCard),
  };
};

export const getAnipmEpisodes = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  const { id, title } = mapMedia(anime);
  const episodes = (anime.episodes || []).map(({ number, title: name }) => ({
    episode: number,
    episodeId: String(number),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+[\d.]+$/i.test(name || '') ? null : name || null,
  }));
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// The franchise's series and movies, plus the title itself. OTHER is a crossover or an ad.
export const getAnipmSeasons = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  const self = mapMedia(anime);
  const related = relationsOf(anime).filter(({ type, relation }) => /^(tv|movie)$/i.test(type) && relation !== 'OTHER');
  const entries = [...related, self].map((entry) => ({
    ...entry,
    date: entry.startDate?.year
      ? entry.startDate.year * 10000 + (entry.startDate.month || 0) * 100 + (entry.startDate.day || 0)
      : null,
  }));
  return { seasons: toSeasons(entries, self.id) };
};

const idsOf = ({ malId, anilistId }) => ({ malId: Number(malId) || null, anilistId: Number(anilistId) || null });

const castOf = (anime, limit) => {
  const { malId, anilistId } = idsOf(anime);
  return fetchCast(anilistId ? { id: anilistId } : { idMal: malId }, limit);
};

export const getAnipmCharacters = async ({ animeId, limit }) => {
  const anime = await fetchAnime(animeId);
  return { id: anime.routeId, ...(await castOf(anime, limit)) };
};

export const getAnipmArt = async ({ animeId, charactersLimit = 24 }) => {
  const anime = await fetchAnime(animeId);
  const { id, title } = mapMedia(anime);
  const { artists, company } = toArtists(anime.studios || []);
  const cast = await castOf(anime, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnipmIds = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  return { id: anime.routeId, ...(await getExternalIds(idsOf(anime))) };
};
