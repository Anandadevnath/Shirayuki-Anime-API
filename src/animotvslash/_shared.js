import { axios, load } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const ANIMOTVSLASH_BASE_URL = 'https://animotvslash.org';

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // path -> promise

const fetchPage = async (path) => {
  const res = await axios.get(`${ANIMOTVSLASH_BASE_URL}${path}`, {
    proxy: false,
    timeout: 25000,
    responseType: 'text',
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: `${ANIMOTVSLASH_BASE_URL}/` },
  });
  if (res.status === 404) throw notFound('Not found on animotvslash');
  if (res.status !== 200) {
    throw Object.assign(new Error(`animotvslash responded ${res.status} for ${path}`), {
      status: res.status === 429 ? 429 : 502,
    });
  }
  return load(res.data);
};

// Pages are large and most endpoints of a title need the same one, so requests
// for one path share it. A failure is not kept.
export const pageGet = (path) => {
  if (!shared.has(path)) {
    const request = fetchPage(path);
    shared.set(path, request);
    request.then(
      () => setTimeout(() => shared.delete(path), SHARED_TTL_MS).unref(),
      () => shared.delete(path),
    );
  }
  return shared.get(path);
};

// "https://animotvslash.org/anime/bleach/" -> "bleach"; null for any other page.
export const animeSlug = (url) => String(url || '').match(/\/anime\/([^/?#]+)\/?$/)?.[1] ?? null;

export const scoreOf = (text) => Number(String(text || '').match(/\d+(\.\d+)?/)?.[0]) || null;

const count = ($item, label) => Number($item.find(`[title="${label}"]`).first().text().trim()) || null;

export const episodeCounts = ($item) => ({
  sub: count($item, 'Subbed episodes'),
  dub: count($item, 'Dubbed episodes'),
  total: count($item, 'Total episodes'),
});

// A card of any listing. Cards that link to an episode have no anime id.
export const parseCard = ($, el) => {
  const $item = $(el);
  const $link = $item.find('a').first();
  return {
    id: animeSlug($link.attr('href')),
    title: $link.attr('title')?.trim() || null,
    jname: null,
    poster: $item.find('img').first().attr('src') || null,
    type: $item.find('.typez').first().text().trim() || null,
    episodes: episodeCounts($item),
  };
};
