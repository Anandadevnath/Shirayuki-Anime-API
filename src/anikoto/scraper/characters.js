import { load } from '../../utils/scrapper-deps.js';
import { fetchCast } from '../../utils/anilist.js';
import { fetchEpisodeListHtml, fetchWatchPage, parseArtists, readNumericId } from './anime.js';

// anikoto lists no characters, but its episode list carries the MAL id that AniList can look up.
const castOfPage = async ({ url, $ }, limit) => {
  const numericId = readNumericId($);
  const list = load(numericId ? await fetchEpisodeListHtml(numericId, url) : '');
  return fetchCast({ idMal: Number(list('a[data-mal]').first().attr('data-mal')) || null }, limit);
};

export const getAnikotoCharacters = async ({ animeId, limit } = {}) => {
  const page = await fetchWatchPage(animeId);
  return { source: page.url, id: page.slug, ...(await castOfPage(page, limit)) };
};

export const getAnikotoArt = async ({ animeId, charactersLimit = 24 } = {}) => {
  const page = await fetchWatchPage(animeId);
  const cast = await castOfPage(page, charactersLimit).catch(() => ({ total: 0, characters: [] }));
  const { artists, company } = parseArtists(page.$);
  return {
    source: page.url,
    anime: { id: page.slug, title: page.$('#w-info h1.title.d-title').first().text().trim() || null },
    artists,
    characters: cast.characters,
    charactersTotal: cast.total,
    company,
  };
};
