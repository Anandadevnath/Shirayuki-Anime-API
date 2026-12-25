import { mapMedia, parseId, readValue, sharedGet } from '../_shared.js';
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

const fetchPage = (animeId) => sharedGet(`/anime/${parseId(animeId)}`);

const fetchAnime = async (animeId) => {
  const anime = readValue(await fetchPage(animeId), 'anime');
  if (!anime?.id) throw notFound(`Anime "${animeId}" not found on animefrenzy`);
  return anime;
};

const artistsOf = ({ studios }) => {
  const edges = studios?.edges || [];
  const names = (isMain) => edges.filter((e) => Boolean(e.isMain) === isMain).map(({ node }) => node?.name).filter(Boolean);
  const main = [...new Set(names(true))];
  return { studios: main, producers: [...new Set(names(false))].filter((name) => !main.includes(name)) };
};

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale.
export const getAnimefrenzyDetails = async ({ animeId }) => {
  const anime = await fetchAnime(animeId);
  const card = mapMedia(anime);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: (anime.synonyms || []).join('; ') || null,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: anime.averageScore ? anime.averageScore / 10 : null,
    episodes: card.episodes,
    genres: (anime.genres || []).map((genre) => genre?.name ?? genre),
    ...artistsOf(anime),
    premiered: premieredLabel(anime.season, anime.seasonYear),
    aired: airedLabel(anime.startDate, anime.endDate),
    status: statusLabel(anime.status),
    duration: anime.duration ? `${anime.duration}m` : null,
    relations: (anime.relations?.edges || [])
      .filter(({ node }) => node?.type === 'ANIME')
      .map(({ node }) => toCard(mapMedia({ ...node, type: null }))),
  };
};

// Upstream has no episode list: `episodes` is the planned total, which is missing for some airing shows.
const countAired = ({ status, episodes, nextAiringEpisode }, meta) => {
  if (/^not/i.test(status || '')) return 0;
  if (nextAiringEpisode?.episode) return nextAiringEpisode.episode - 1;
  if (episodes) return episodes;
  const now = Date.now();
  const aired = Object.values(meta || {}).filter(({ airDate }) => airDate && Date.parse(airDate) <= now);
  return Math.max(0, ...aired.map(({ episodeNumber }) => episodeNumber || 0));
};

export const getAnimefrenzyEpisodes = async ({ animeId }) => {
  const [anime, meta] = await Promise.all([
    fetchAnime(animeId),
    sharedGet(`/api/meta-episodes/${parseId(animeId)}`).catch(() => null), // only the titles
  ]);
  const { id, title } = mapMedia(anime);
  const episodes = Array.from({ length: countAired(anime, meta?.episodes) }, (_, i) => {
    const name = meta?.episodes?.[i + 1]?.title?.en;
    return {
      episode: i + 1,
      episodeId: String(i + 1),
      title: /^episode\s+[\d.]+$/i.test(name || '') ? null : name || null,
    };
  });
  return { id, title, totalEpisodes: episodes.length, episodes };
};

export const getAnimefrenzySeasons = async ({ animeId }) => {
  const [anime, html] = await Promise.all([fetchAnime(animeId), fetchPage(animeId)]);
  const self = { ...mapMedia(anime), startDate: anime.startDate };
  const listed = (readValue(html, 'seasons') || []).map((m) => ({ ...mapMedia(m), startDate: m.startDate }));
  const entries = (listed.some(({ id }) => id === self.id) ? listed : [...listed, self]).map((entry) => ({
    ...entry,
    date: entry.startDate?.year
      ? entry.startDate.year * 10000 + (entry.startDate.month || 0) * 100 + (entry.startDate.day || 0)
      : null,
  }));
  return { seasons: toSeasons(entries, self.id) };
};

export const getAnimefrenzyCharacters = async ({ animeId, limit }) => {
  const { id } = await fetchAnime(animeId);
  return { id: String(id), ...(await fetchCast({ id }, limit)) };
};

export const getAnimefrenzyArt = async ({ animeId, charactersLimit = 24 }) => {
  const anime = await fetchAnime(animeId);
  const { id, title } = mapMedia(anime);
  const { studios, producers } = artistsOf(anime);
  const { artists, company } = toArtists(studios, producers);
  const cast = await fetchCast({ id: anime.id }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnimefrenzyIds = async ({ animeId }) => {
  const { id } = await fetchAnime(animeId);
  return { id: String(id), ...(await getExternalIds({ anilistId: id })) };
};
