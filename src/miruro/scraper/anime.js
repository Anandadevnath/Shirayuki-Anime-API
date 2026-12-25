import { mapMedia, sharedGet } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import {
  airedLabel,
  notFound,
  plainText,
  premieredLabel,
  statusLabel,
  toArtists,
  toCard,
  toSeasons,
} from '../../utils/anime-shape.js';

// `/anime/{upstream id}` for an AniList id, or for the upstream id of a title without one.
export const animePath = async (animeId) => {
  if (/^[\w-]{32}$/.test(animeId)) return `/anime/${animeId}`;
  if (/^[1-9]\d{0,8}$/.test(animeId)) {
    const { data } = await sharedGet(`/anime?anilist_id_in=${animeId}&limit=100`);
    if (data.length) return `/anime/${data[0].id}`;
  }
  throw notFound(`Anime "${animeId}" not found on miruro`);
};

export const fetchMiruroAnime = async (animeId) => sharedGet(await animePath(animeId));

const malIdOf = (anime) => Number(anime.external_ids?.mal?.[0]) || null;
const anilistIdOf = (anime) => Number(anime.external_ids?.anilist?.[0]) || null;

const castOf = (anime, limit) => {
  const id = anilistIdOf(anime);
  return fetchCast(id ? { id } : { idMal: malIdOf(anime) }, limit);
};

const artistsOf = ({ studios }) => {
  const names = (isStudio) =>
    (studios || []).filter((s) => Boolean(s.is_animation_studio) === isStudio).map(({ name }) => name);
  const main = [...new Set(names(true))];
  return { studios: main, producers: [...new Set(names(false))].filter((name) => !main.includes(name)) };
};

const dateParts = (date) => {
  const [year, month, day] = String(date || '').split('-').map(Number);
  return { year, month, day };
};

const toCards = (list) => list.map(({ anime }) => anime).filter((m) => m && !m.is_adult).map((m) => toCard(mapMedia(m)));

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale.
export const getMiruroDetails = async ({ animeId }) => {
  const path = await animePath(animeId);
  const [anime, relations] = await Promise.all([
    sharedGet(path),
    sharedGet(`${path}/relations`).catch(() => ({ data: [] })),
  ]);
  const card = mapMedia(anime);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: [...new Set((anime.alternate_titles || []).map(({ value }) => value))].join('; ') || null,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: card.score ? card.score / 10 : null,
    episodes: card.episodes,
    genres: anime.genres || [],
    ...artistsOf(anime),
    premiered: premieredLabel(anime.season, anime.season_year),
    aired: airedLabel(dateParts(anime.started_on), dateParts(anime.ended_on)),
    status: statusLabel(anime.status),
    duration: anime.episode_duration_minutes ? `${anime.episode_duration_minutes}m` : null,
    malScore: anime.mal_score || null,
    relations: toCards(relations.data),
  };
};

// Upstream also lists a show's extras (numbered from 20001) and episodes that have not aired yet.
// `kind` does not tell extras apart: the only episode of an OVA can be a `special` too.
export const readEpisodes = async (animeId) => {
  const path = await animePath(animeId);
  const [anime, { data }] = await Promise.all([sharedGet(path), sharedGet(`${path}/episodes?limit=10000`)]);
  const { raw = 0, sub = 0, dub = 0 } = anime.episode_counts || {};
  const episodes = data.filter(({ episode_number: number }) => number <= 20000).slice(0, Math.max(raw, sub, dub));
  return { anime, path, episodes };
};

export const getMiruroEpisodes = async ({ animeId }) => {
  const { anime, episodes: list } = await readEpisodes(animeId);
  const { id, title } = mapMedia(anime);
  const episodes = list.map(({ episode_number: number, title: name }) => ({
    episode: number,
    episodeId: String(number),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+[\d.]+$/i.test(name || '') ? null : name || null,
  }));
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// The series and movies of the franchise in release order, plus the title itself.
export const getMiruroSeasons = async ({ animeId }) => {
  const path = await animePath(animeId);
  const [anime, show] = await Promise.all([
    sharedGet(path),
    // A title without a franchise has no such page.
    sharedGet(`${path}/show`).catch((error) => {
      if (error.status === 404) return null;
      throw error;
    }),
  ]);
  const order = show?.order_release || [];
  const entries = [anime, ...(show?.data || [])]
    .filter((m) => m.id === anime.id || ((m.format === 'TV' || m.format === 'MOVIE') && !m.is_adult))
    .map((m) => ({ ...mapMedia(m), date: order.includes(m.id) ? order.indexOf(m.id) : null }));
  return { seasons: toSeasons(entries, mapMedia(anime).id) };
};

export const getMiruroCharacters = async ({ animeId, limit }) => {
  const anime = await fetchMiruroAnime(animeId);
  return { id: mapMedia(anime).id, ...(await castOf(anime, limit)) };
};

export const getMiruroArtists = async ({ animeId }) => {
  const { studios, producers } = artistsOf(await fetchMiruroAnime(animeId));
  return toArtists(studios, producers);
};

export const getMiruroArt = async ({ animeId, charactersLimit = 24 }) => {
  const anime = await fetchMiruroAnime(animeId);
  const { id, title } = mapMedia(anime);
  const { studios, producers } = artistsOf(anime);
  const { artists, company } = toArtists(studios, producers);
  const cast = await castOf(anime, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getMiruroIds = async ({ animeId }) => {
  const anime = await fetchMiruroAnime(animeId);
  const { kitsu, tmdb_tv: tmdbTv, tmdb_movie: tmdbMovie, imdb } = anime.external_ids || {};
  const ids = await getExternalIds({ malId: malIdOf(anime), anilistId: anilistIdOf(anime) });
  return {
    id: mapMedia(anime).id,
    ...ids,
    kitsuId: Number(kitsu?.[0]) || ids.kitsuId,
    tmdbId: Number(tmdbTv?.[0] ?? tmdbMovie?.[0]) || ids.tmdbId,
    imdbId: imdb?.[0] ?? ids.imdbId,
  };
};

export const getMiruroRecommendations = async ({ animeId }) => {
  const path = await animePath(animeId);
  const [anime, { data }] = await Promise.all([sharedGet(path), sharedGet(`${path}/recommendations`)]);
  return { id: mapMedia(anime).id, recommendations: toCards(data) };
};
