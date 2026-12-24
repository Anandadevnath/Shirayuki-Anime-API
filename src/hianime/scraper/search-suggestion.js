import { load } from '../../utils/scrapper-deps.js';
import { HIANIME_BASE_URL, pageGet } from './_shared.js';
import { extractFlwItems } from './cards.js';

// Autocomplete: fetch the keyword search page and return a compact list of the
// top matching titles. HiAnime has no public JSON suggestion endpoint, so we
// reuse the (paginated) search results and slice the first page.
export const getHianimeSearchSuggestion = async ({ q } = {}) => {
  const keyword = String(q || '').trim();
  if (!keyword) {
    const err = new Error('q query parameter is required');
    err.status = 400;
    throw err;
  }

  const url = `${HIANIME_BASE_URL}/search?keyword=${encodeURIComponent(keyword)}`;
  const html = await pageGet(url);
  const $ = load(html);

  return { suggestions: extractFlwItems($, '#main-content .flw-item').slice(0, 10) };
};
