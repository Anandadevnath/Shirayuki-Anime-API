import { apiGet, mapMedia } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { airedLabel, plainText, premieredLabel, statusLabel, toArtists, toCard, toSeasons } from '../../utils/anime-shape.js';

const animePath = (animeId) => encodeURIComponent(animeId);

// { meta, relations, recommendations }
const fetchExtra = (animeId) => apiGet(`/watch/${animePath(animeId)}/extra`);

export const fetchEpisodes = async (animeId) => (await apiGet(`/watch/${animePath(animeId)}`)).episodes || [];

const studiosOf = ({ studios }) => (studios?.nodes || []).map(({ name }) => name);
const toCards = (nodes) => nodes.filter((node) => node?.slug).map((node) => toCard(mapMedia(node)));

// Same keys/order as hianime /anime/:animeId. `rating` is AniList's average on
// hianime's 10-point scale.
export const getAnilightDetails = async ({ animeId }) => {
  const { meta, relations } = await fetchExtra(animeId);
  const card = mapMedia(meta);
  return {
    id: card.id,
    title: card.title,
    jname: card.jname,
    alias: meta.title?.native || null,
    poster: card.poster,
    description: plainText(card.description),
    type: card.type,
    rating: card.score ? card.score / 10 : null,
    episodes: { sub: card.episodes.sub, dub: card.episodes.dub },
    genres: meta.genres || [],
    studios: studiosOf(meta),
    premiered: premieredLabel(meta.season, meta.seasonYear),
    aired: airedLabel(meta.startDate, meta.endDate, meta.status === 'FINISHED'),
    status: statusLabel(meta.status),
    duration: meta.duration ? `${meta.duration}m` : null,
    relations: toCards((relations?.edges || []).map(({ node }) => node)),
  };
};

export const getAnilightEpisodes = async ({ animeId }) => {
  const [{ meta }, list] = await Promise.all([fetchExtra(animeId), fetchEpisodes(animeId)]);
  const { id, title } = mapMedia(meta);
  const episodes = list.map(({ number, title: name }) => ({
    episode: number,
    episodeId: String(number),
    // Unnamed episodes come as "Episode N", which only repeats `episode`.
    title: /^episode\s+[\d.]+$/i.test(name || '') ? null : name || null,
  }));
  return { id, title, totalEpisodes: episodes.length, episodes };
};

// The series and movies in upstream's watch order, plus the title itself.
export const getAnilightSeasons = async ({ animeId }) => {
  const [{ meta }, order] = await Promise.all([fetchExtra(animeId), apiGet(`/anime/${animePath(animeId)}/watch-order`)]);
  const self = mapMedia(meta);
  const entries = (Array.isArray(order) ? order : [])
    .filter(({ node }) => node?.slug)
    .map(({ node, sequence }) => ({ ...mapMedia(node), date: sequence }))
    .filter(({ id, type }) => id === self.id || type === 'TV' || type === 'MOVIE');
  if (!entries.some(({ id }) => id === self.id)) entries.push(self);
  return { seasons: toSeasons(entries, self.id) };
};

export const getAnilightCharacters = async ({ animeId, limit }) => {
  const { meta } = await fetchExtra(animeId);
  return { id: meta.slug, ...(await fetchCast({ id: meta.anilistId }, limit)) };
};

export const getAnilightArt = async ({ animeId, charactersLimit = 24 }) => {
  const { meta } = await fetchExtra(animeId);
  const { id, title } = mapMedia(meta);
  const { artists, company } = toArtists(studiosOf(meta));
  const cast = await fetchCast({ id: meta.anilistId }, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  return { anime: { id, title }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getAnilightIds = async ({ animeId }) => {
  const { meta } = await fetchExtra(animeId);
  return { id: meta.slug, ...(await getExternalIds({ malId: meta.idMal, anilistId: meta.anilistId })) };
};

export const getAnilightRecommendations = async ({ animeId }) => {
  const { meta, recommendations } = await fetchExtra(animeId);
  return {
    id: meta.slug,
    recommendations: toCards((recommendations?.nodes || []).map(({ mediaRecommendation }) => mediaRecommendation)),
  };
};
