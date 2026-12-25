import { mapMedia, sharedGet } from '../_shared.js';
import { toCard, toPage } from '../../utils/anime-shape.js';

const PER_PAGE = 20; // same as the site's own search page

// The only list that upstream pages through: it has no catalog, genre or ranking pages.
const search = async ({ q, page, limit = PER_PAGE }) => {
  const currentPage = toPage(page);
  const query = new URLSearchParams({ q, page: String(currentPage), limit: String(limit), sfw: 'true' });
  const { data, pagination } = await sharedGet(`/api/anime/search?${query}`);
  return {
    items: (data || []).map(mapMedia),
    pagination: {
      currentPage,
      hasNextPage: Boolean(pagination?.has_next_page),
      totalPages: Math.max(1, pagination?.last_visible_page || 1),
    },
  };
};

export const getAnimefrenzySearch = async (options) => {
  const { items, pagination } = await search(options);
  // The frontend also matches on `episodes` with the total.
  return { results: items.map((item) => ({ ...toCard(item), episodes: item.episodes })), pagination };
};

export const getAnimefrenzySearchSuggestion = async ({ q }) => ({
  suggestions: (await search({ q, limit: 10 })).items.map(toCard),
});
