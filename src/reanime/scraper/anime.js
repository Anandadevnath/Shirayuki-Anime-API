import { apiGet, mapAnimeCard, normalizeAnimeId } from '../_shared.js';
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

// Fetch full anime details + the fields needed by the flix server resolver
// (anilist id + mal id are both required to build the flix request).
export const fetchReanimeAnime = async (animeId) => {
  const clean = normalizeAnimeId(animeId);
  if (!clean) {
    const err = new Error('animeId path parameter is required (e.g. naruto-bjfend)');
    err.status = 400;
    throw err;
  }

  let raw;
  try {
    raw = await apiGet(`/anime/${encodeURIComponent(clean)}`);
  } catch (error) {
    if (error.response) {
      const upstreamStatus = error.response.status;
      const upstreamMsg = String(error.response.data?.error || '');
      // reanime signals an unknown id with HTTP 400 ("could not extract anime
      // ID from identifier"), so treat that (and 404) as not-found; other
      // upstream statuses are surfaced as 502.
      const notFound = upstreamStatus === 404 || upstreamStatus === 400;
      const err = new Error(
        notFound
          ? `Anime not found (${clean})`
          : `Upstream error for ${clean} (HTTP ${upstreamStatus}${
              upstreamMsg ? `: ${upstreamMsg}` : ''
            })`,
      );
      err.status = notFound ? 404 : 502;
      throw err;
    }
    throw error;
  }

  if (!raw?.anime_id) {
    const err = new Error(`Anime not found (${clean})`);
    err.status = 404;
    throw err;
  }

  const details = { animeId: raw.anime_id, anilistId: raw.anilist_id || null, malId: raw.mal_id || null };
  return { details, raw, anilistId: details.anilistId, malId: details.malId };
};

const relationsOf = (raw) =>
  (raw.relations || [])
    .filter((r) => r.anime_id && r.anime_id !== raw.anime_id)
    .map((r) => toCard(mapAnimeCard(r)));

const artistsOf = ({ studios = [] }) => {
  const names = (isMain) => [...new Set((studios || []).filter((s) => s.name && Boolean(s.is_main) === isMain).map((s) => s.name))];
  const main = names(true);
  return { studios: main, producers: names(false).filter((name) => !main.includes(name)) };
};

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale.
export const getReanimeAnimeDetails = async ({ animeId } = {}) => {
  const { raw } = await fetchReanimeAnime(animeId);
  const card = mapAnimeCard(raw);
  const { studios, producers } = artistsOf(raw);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: (raw.synonyms || []).join('; ') || null,
    poster: card.poster,
    description: plainText(raw.description),
    type: card.type,
    rating: raw.average_score ? raw.average_score / 10 : null,
    episodes: toCard(card).episodes,
    genres: raw.genres || [],
    studios,
    producers,
    premiered: premieredLabel(raw.season, raw.season_year),
    aired: airedLabel(raw.start_date, raw.end_date),
    status: statusLabel(raw.status),
    duration: raw.duration ? `${raw.duration}m` : null,
    malScore: raw.mal_score || null,
    relations: relationsOf(raw),
  };
};

// Upstream pages with limit/offset; a limit above 2000 silently becomes 30.
const ALL_EPISODES = 2000;

export const getReanimeEpisodes = async ({ animeId } = {}) => {
  const { raw } = await fetchReanimeAnime(animeId);
  const { id, title } = mapAnimeCard(raw);
  const data = await apiGet(`/anime/${encodeURIComponent(id)}/episodes`, { limit: ALL_EPISODES, offset: 0 });
  const episodes = (data?.data || []).map((ep) => ({
    episode: ep.episode_number ?? null,
    episodeId: ep.episodeId || (ep.episode_number != null ? `ep-${ep.episode_number}` : null),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+\d+$/i.test(ep.title || '') ? null : ep.title || null,
  }));
  return { id, title, totalEpisodes: episodes.length, episodes };
};

export const getReanimeCharacters = async ({ animeId, limit } = {}) => {
  const { details, anilistId } = await fetchReanimeAnime(animeId);
  // reanime's own character list has no pictures and no voice actors.
  return { id: details.animeId, ...(await fetchCast({ id: anilistId }, limit)) };
};

export const getReanimeArtists = async ({ animeId } = {}) => {
  const { studios, producers } = artistsOf((await fetchReanimeAnime(animeId)).raw);
  return toArtists(studios, producers);
};

export const getReanimeArt = async ({ animeId, charactersLimit = 24 } = {}) => {
  const { raw, anilistId } = await fetchReanimeAnime(animeId);
  const { id, title } = mapAnimeCard(raw);
  const { studios, producers } = artistsOf(raw);
  const { artists, company } = toArtists(studios, producers);
  const cast = await fetchCast({ id: anilistId }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

const SEASONS = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

// The series and movies among the prequels, sequels and side stories, plus the title itself.
export const getReanimeSeasons = async ({ animeId } = {}) => {
  const { raw } = await fetchReanimeAnime(animeId);
  const related = (raw.relations || []).filter(
    ({ anime_id, format, relation_type }) =>
      anime_id !== raw.anime_id &&
      ((format === 'TV' && ['SEQUEL', 'PREQUEL'].includes(relation_type)) || format === 'MOVIE'),
  );
  const entries = [raw, ...related].map((entry) => ({
    ...mapAnimeCard(entry),
    date: entry.season_year ? entry.season_year * 4 + Math.max(0, SEASONS.indexOf(entry.season)) : null,
  }));
  return { seasons: toSeasons(entries, raw.anime_id) };
};

export const getReanimeIds = async ({ animeId } = {}) => {
  const { details } = await fetchReanimeAnime(animeId);
  return { id: details.animeId, ...(await getExternalIds(details)) };
};

export const getReanimeRecommendations = async ({ animeId } = {}) => {
  const { details } = await fetchReanimeAnime(animeId);
  const data = await apiGet(`/anime/${encodeURIComponent(details.animeId)}/recommendations`);
  // These cards name their id `id` instead of `anime_id`.
  const cards = (data?.recommendations || []).map((r) => toCard(mapAnimeCard({ ...r, anime_id: r.id })));
  return { id: details.animeId, recommendations: cards.filter(({ id }) => id) };
};
