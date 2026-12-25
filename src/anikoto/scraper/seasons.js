import { load } from '../../utils/scrapper-deps.js';
import {
  isFranchiseMovie,
  isPureSeasonTitle,
  parsePartNumber,
  seasonOf,
  toBaseTitle,
} from '../../hianime/scraper/seasons.js';
import { fragmentGet } from '../_shared.js';
import { fetchWatchPage, parseAnimeDetails, readNumericId } from './anime.js';
import { getAnikotoSearch } from './search.js';

const numberAfter = (word, label) => Number(label.match(new RegExp(`\\b${word}\\s*(\\d+)`, 'i'))?.[1]) || null;

// Card of a season that the search did not return; its page has no sub/dub counts.
const cardFromPage = async (id) => {
  const { titleEl, poster, detailRows } = parseAnimeDetails((await fetchWatchPage(id)).$);
  return { title: titleEl.text().trim() || null, poster, type: [detailRows.Type].flat()[0] ?? null };
};

// Many titles have no season strip upstream. For those, match the search results by
// title as hianime does: numbered seasons first, then "Final Season", then movies.
const matchByTitle = (cards, base, slug) => {
  const rank = ({ isMovie, season, part }) => (isMovie ? 1e4 : (season ?? 99) * 10 + (part ?? 0));
  return cards
    .filter((card) => card.id && (card.id === slug || isPureSeasonTitle(card.title, base) || isFranchiseMovie(card, base)))
    .map((card) => ({
      id: card.id,
      season: seasonOf(card, base) ?? (card.id === slug ? numberAfter('season', card.title) : null),
      part: parsePartNumber(card.title),
      isMovie: isFranchiseMovie(card, base),
    }))
    .sort((a, b) => rank(a) - rank(b));
};

// Upstream's season strip has the order and a short label ("Season 2, Part 2"),
// but only a banner, so titles, posters and counts come from its search.
export const getAnikotoSeasons = async ({ animeId } = {}) => {
  const { slug, url, $: page } = await fetchWatchPage(animeId);
  const numericId = readNumericId(page);
  const $ = load(numericId ? await fragmentGet(`/api/seasons/${numericId}`, url) : '');
  const strip = $('.season')
    .map((_, el) => ({
      id: $(el).find('a').attr('href')?.match(/\/watch\/([^/?#]+)/)?.[1] ?? null,
      label: $(el).find('.name').text().trim(),
    }))
    .get()
    .filter(({ id }) => id)
    .map((row) => ({ ...row, season: numberAfter('season', row.label), part: numberAfter('part', row.label) }));

  const base = toBaseTitle(parseAnimeDetails(page).titleEl.text()) || slug;
  const { results } = await getAnikotoSearch({ q: base });
  const cards = new Map(results.map((card) => [card.id, card]));

  const seasons = [];
  for (const { id, label, season, part } of strip.length ? strip : matchByTitle(results, base, slug)) {
    const { title, poster, type, episodes } =
      cards.get(id) ?? (await cardFromPage(id).catch(() => ({ title: label })));
    seasons.push({
      id,
      title,
      poster,
      type,
      episodes,
      isCurrent: id === slug,
      isMovie: /^movie$/i.test(type || ''),
      season,
      part,
      order: seasons.length,
    });
  }
  return { source: url, seasons };
};
