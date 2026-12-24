import { load } from '../../utils/scrapper-deps.js';
import { HIANIME_BASE_URL, pageGet, slugIdFromUrl } from './_shared.js';
import { parseAnimeFullTitle } from './seasons.js';
import { parseAniscArtists } from './artists.js';
import { getHianimeCharacters } from './characters.js';

/**
 * Fact sheet for "the anime I'm watching" — studios/producers artists,
 * character cast and the lead animation company. All sub-sources
 * are probed and cached, so repeated hits stay well under a second.
 */
export const getHianimeArt = async ({ animeId, charactersLimit = 24 } = {}) => {
  const raw = String(animeId || '').trim();
  if (!raw) {
    const err = new Error('animeId path parameter is required (e.g. one-piece-1)');
    err.status = 400;
    throw err;
  }
  const clean = raw.replace(/^\/+|\/+$/g, '');
  const url = `${HIANIME_BASE_URL}/${clean}`;
  const [html, cast] = await Promise.all([
    pageGet(url),
    // Characters + voice actors from the characters theme API.
    getHianimeCharacters({ animeId: clean, limit: charactersLimit }).catch(() => ({ characters: [], total: 0 })),
  ]);
  const $ = load(html);
  const { artists, company } = parseAniscArtists($);

  return {
    source: url,
    // The frontend's schema rejects a response without `anime`, though it renders none of it.
    anime: { id: slugIdFromUrl(url), title: parseAnimeFullTitle($) || null },
    artists,
    characters: cast.characters,
    charactersTotal: cast.total,
    company,
  };
};
