import { axios } from './scrapper-deps.js';

const ANIZIP_URL = 'https://api.ani.zip/mappings';
const TTL_MS = 24 * 60 * 60 * 1000; // these ids practically never change
const cache = new Map();

const toNumber = (value) => Number(value) || null;

const fetchMapping = async (params) => {
  const key = JSON.stringify(params);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.mapping;
  try {
    const { data } = await axios.get(ANIZIP_URL, { params, proxy: false, timeout: 10000 });
    const mapping = data?.mappings || {};
    cache.set(key, { mapping, expiresAt: Date.now() + TTL_MS });
    return mapping;
  } catch (err) {
    // The provider's own ids are still useful without the rest (404 = title not mapped).
    if (err.response?.status !== 404) console.warn(`[ani.zip] ${key} failed: ${err.message}`);
    return {};
  }
};

// Ids of a title on other sites. The ids a provider already knows win over ani.zip's.
export const getExternalIds = async ({ malId, anilistId }) => {
  if (!malId && !anilistId) return {};
  const mapping = await fetchMapping(anilistId ? { anilist_id: anilistId } : { mal_id: malId });
  return {
    malId: toNumber(malId) ?? toNumber(mapping.mal_id),
    anilistId: toNumber(anilistId) ?? toNumber(mapping.anilist_id),
    kitsuId: toNumber(mapping.kitsu_id),
    tmdbId: toNumber(mapping.themoviedb_id),
    imdbId: mapping.imdb_id || null,
  };
};
