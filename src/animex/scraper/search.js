import { badRequest, toCard } from '../../utils/anime-shape.js';
import { fetchCatalog } from './home.js';

// Keyword search over the site's own catalogAnime. `q` is optional: without it
// this paginates the whole catalog, like animex.one/catalog.
export const getAnimexSearch = async ({ q, page } = {}) => {
  const keyword = String(q || '').trim();
  const { results, pagination } = await fetchCatalog({ page, filter: keyword ? { query: keyword } : {} });
  return {
    // The frontend matches on `episodes` with the total and takes the id from `publicId`.
    results: results.map((item) => ({ ...toCard(item), episodes: item.episodes, publicId: item.id })),
    pagination,
  };
};

// No dedicated autocomplete endpoint, so reuse the catalog with a small limit.
export const getAnimexSearchSuggestion = async ({ q } = {}) => {
  const keyword = String(q || '').trim();
  if (!keyword) throw badRequest('q query parameter is required');
  const { results } = await fetchCatalog({ perPage: 10, filter: { query: keyword } });
  return { suggestions: results.map(toCard) };
};
