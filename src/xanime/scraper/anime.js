import { absolute, episodeCounts, pageGet } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { badRequest, notFound, toArtists } from '../../utils/anime-shape.js';

const fetchTitle = async (animeId) => {
  if (!/^\d+(-[\w-]+)?$/.test(String(animeId || ''))) throw badRequest('animeId must look like "88514-one-piece"');
  const $ = await pageGet(`/title/${animeId}`);
  // Upstream answers 200 for a title that it does not have.
  if (!$('h1').length) throw notFound(`Anime "${animeId}" not found on xanime`);
  return $;
};

const titleOf = ($) => $('h1').first().text().trim();

// The value next to a "Label:" of the info box, which the page holds twice.
const infoBox = ($, label) => $('span').filter((_, el) => $(el).text().trim() === `${label}:`).first().next();
const texts = ($, $box) =>
  $box.find('span').filter((_, el) => !$(el).children().length).map((_, el) => $(el).text().trim()).get()
    .filter((text) => text && text !== ',');

const headerCounts = ($) => episodeCounts($('h1').first().parent());

// Same keys/order as hianime /anime/:animeId.
export const getXanimeDetails = async ({ animeId }) => {
  const $ = await fetchTitle(animeId);
  const info = (label) => infoBox($, label).text().trim() || null;
  const status = info('Status')?.replace(/_/g, ' ');
  return {
    id: animeId,
    title: titleOf($),
    jname: null,
    alias: info('Japanese'),
    poster: absolute($('meta[property="og:image"]').attr('content')),
    description: $('react-island').first().text().trim() || null,
    type: info('Type'),
    malScore: Number(info('MAL Score')) / 10 || null,
    episodes: headerCounts($),
    genres: texts($, infoBox($, 'Genres')),
    studios: texts($, infoBox($, 'Studios')),
    // Upstream repeats the year: "Spring 2024 2024".
    premiered: info('Premiered')?.match(/^\w+ \d{4}/)?.[0] ?? null,
    status:
      { 'finished airing': 'Finished Airing', 'currently airing': 'Currently Airing', 'not yet aired': 'Not yet aired' }[
        status
      ] ?? status ?? null,
    duration: info('Duration')?.replace(/ min per ep$/, 'm') ?? null,
  };
};

export const getXanimeEpisodes = async ({ animeId }) => {
  const $ = await fetchTitle(animeId);
  const { sub, dub } = headerCounts($);
  const listed = $('a[href*="-episode-"]').map((_, el) => Number($(el).text().trim())).get().filter(Boolean);
  // The page lists only the first 50 episodes, so the counts give the rest.
  const last = Math.max(sub || 0, dub || 0);
  const numbers = last > 50 ? Array.from({ length: last }, (_, i) => i + 1) : [...new Set(listed)];
  const episodes = numbers.map((episode) => ({ episode, episodeId: String(episode) }));
  return { id: animeId, title: titleOf($), totalEpisodes: episodes.length, episodes };
};

const readIds = ($) => {
  const idIn = (site) => Number($(`a[href^="https://${site}/anime/"]`).attr('href')?.match(/\/anime\/(\d+)/)?.[1]) || null;
  return { malId: idIn('myanimelist.net'), anilistId: idIn('anilist.co') };
};

const castOf = ($, limit) => {
  const { malId, anilistId } = readIds($);
  if (!malId && !anilistId) throw notFound('xanime gives no AniList or MAL id for this title');
  return fetchCast(anilistId ? { id: anilistId } : { idMal: malId }, limit);
};

export const getXanimeCharacters = async ({ animeId, limit }) => ({
  id: animeId,
  ...(await castOf(await fetchTitle(animeId), limit)),
});

export const getXanimeArt = async ({ animeId, charactersLimit = 24 }) => {
  const $ = await fetchTitle(animeId);
  const { artists, company } = toArtists(texts($, infoBox($, 'Studios')));
  const cast = await Promise.resolve()
    .then(() => castOf($, charactersLimit))
    .catch(() => ({ total: 0, characters: [] }));
  return { anime: { id: animeId, title: titleOf($) }, artists, characters: cast.characters, charactersTotal: cast.total, company };
};

export const getXanimeIds = async ({ animeId }) => ({
  id: animeId,
  ...(await getExternalIds(readIds(await fetchTitle(animeId)))),
});
