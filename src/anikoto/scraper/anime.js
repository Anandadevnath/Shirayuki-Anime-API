import { load } from '../../utils/scrapper-deps.js';
import {
  ANIKOTO_BASE_URL,
  pageGet,
  ajaxGet,
  fragmentGet,
} from '../_shared.js';

// The /watch/{slug} page that every per-anime endpoint starts from.
export const fetchWatchPage = async (animeId) => {
  const clean = String(animeId || '').trim();
  if (!clean) {
    const err = new Error('animeId path parameter is required (e.g. naruto-eybxz)');
    err.status = 400;
    throw err;
  }

  const slug = clean.replace(/^\/+|^watch\//, '');
  const url = `${ANIKOTO_BASE_URL}/watch/${slug}`;
  const html = await pageGet(url, `${ANIKOTO_BASE_URL}/`);
  const $ = load(html);
  return { slug, url, $ };
};

// Numeric anime id: #watch-main[data-id] on the watch page.
export const readNumericId = ($) => $('#watch-main').attr('data-id') || null;

// Parse the details of an anime from its /watch/{slug} page.
export const parseAnimeDetails = ($) => {
  const id = readNumericId($);
  const titleEl = $('#w-info h1.title.d-title').first();
  const poster = $('#w-info .poster img').first().attr('src') || null;
  const description = $('#w-info .synopsis .content').first().text().trim() || null;
  const namesText = $('#w-info .names').first().text().trim();
  const aliases = namesText.split(';').map((s) => s.trim()).filter(Boolean);

  const rating = $('#w-info .meta.icons i.rating').first().text().trim() || null;

  const detailRows = {};
  $('.bmeta .meta > div').each((_, el) => {
    const row = $(el);
    const label = row.clone().children().remove().end().text().trim().replace(/:\s*$/, '');
    if (!label) return;
    const links = row.find('a').map((__, a) => $(a).text().trim()).get().filter(Boolean);
    if (links.length) detailRows[label] = links;
    else {
      const value = row.find('span').first().text().trim();
      detailRows[label] = value || null;
    }
  });

  return { id, titleEl, poster, description, aliases, rating, detailRows };
};

// GET /ajax/episode/list/{numericId} -> { result: html }
export const fetchEpisodeListHtml = async (numericId, referer) => {
  const data = await ajaxGet(
    `/ajax/episode/list/${encodeURIComponent(numericId)}`,
    referer || `${ANIKOTO_BASE_URL}/`,
  );
  return data?.result || '';
};

// Parse the episode anchors out of the ajax episode-list HTML. Episodes can be
// rendered under several .ep-range uls, so de-dupe by numeric episodeId.
export const parseEpisodes = ($) =>
  $('a[data-id][data-num]')
    .map((_, el) => {
      const a = $(el);
      const num = Number(a.attr('data-num')) || 1;
      const idsToken = a.attr('data-ids') || null;
      const liTitle = a.closest('li').attr('title') || null;
      return {
        episode: num,
        episodeId: a.attr('data-id') || null,
        // Unnamed episodes come as "Episode N", which only repeats `episode`.
        title: /^episode\s+\d+$/i.test(liTitle) ? null : liTitle,
        isFiller: a.attr('data-filler') === '1',
        hasSub: a.attr('data-sub') === '1',
        hasDub: a.attr('data-dub') === '1',
        token: idsToken,
      };
    })
    .get()
    .filter((ep, index, list) => list.findIndex((e) => e.episodeId === ep.episodeId) === index);


const toArray = (v) => (Array.isArray(v) ? v : v ? [v] : []);

// "Related" cards of an anime. They only show a planned episode total, so no sub/dub counts.
const fetchRelations = async (numericId, slug, referer) => {
  const $ = load(await fragmentGet(`/api/watch-order/${numericId}`, referer));
  return parseSideCards($, $('.item'), slug);
};

const parseSideCards = ($, items, slug) =>
  items
    .map((_, el) => {
      const titleEl = $(el).find('.name').first();
      const href = titleEl.attr('href') || $(el).attr('href');
      return {
        id: href?.match(/\/watch\/([^/?#]+)/)?.[1] ?? null,
        title: titleEl.text().trim() || null,
        jname: titleEl.attr('data-jp') || null,
        poster: $(el).find('.poster img').attr('src') || null,
        type: $(el).find('.meta .dot:not(.score)').first().text().trim() || null,
      };
    })
    .get()
    .filter(({ id }) => id && id !== slug);

// The sidebar's "Recommended" block; "Trending" next to it uses the same markup.
export const getAnikotoRecommendations = async ({ animeId } = {}) => {
  const { slug, url, $ } = await fetchWatchPage(animeId);
  const section = $('.w-side-section').filter((_, el) => $(el).find('.head .title').first().text().trim() === 'Recommended');
  return { source: url, id: slug, recommendations: parseSideCards($, section.find('.item'), slug) };
};

export const getAnikotoAnimeDetails = async ({ animeId } = {}) => {
  const { slug, url, $ } = await fetchWatchPage(animeId);

  const parsed = parseAnimeDetails($);
  const { detailRows } = parsed;

  const firstOrNull = (v) => (Array.isArray(v) ? v[0] ?? null : v ?? null);
  const airedText = detailRows.Aired || null;
  const malRaw = String(firstOrNull(detailRows.MAL) || '').replace(/[^\d.]/g, '');
  const malScore = malRaw ? Number(malRaw) : null;
  const totalFromMeta = Number(String(firstOrNull(detailRows.Episodes) || '').replace(/\D/g, '')) || null;

  const [episodesList, relations] = parsed.id
    ? await Promise.all([
        fetchEpisodeListHtml(parsed.id, url).then((html) => parseEpisodes(load(html))),
        fetchRelations(parsed.id, slug, url).catch(() => []),
      ])
    : [[], []];
  const count = (flag) => (episodesList.length ? episodesList.filter((e) => e[flag]).length : null);
  // Upstream writes "23m min"; hianime uses "23m".
  const minutes = String(firstOrNull(detailRows.Duration) || '').match(/(\d+)\s*m/);

  // Same keys/order as hianime /anime/:animeId.
  return {
    source: url,
    id: slug,
    title: parsed.titleEl.text().trim() || null,
    jname: parsed.titleEl.attr('data-jp') || null,
    alias: parsed.aliases.join('; ') || null,
    poster: parsed.poster,
    description: parsed.description,
    type: firstOrNull(detailRows.Type),
    rating: null, // anikoto only shows an age rating (PG-13); hianime's rating is numeric
    episodes: { sub: count('hasSub') ?? totalFromMeta, dub: count('hasDub') },
    genres: toArray(detailRows.Genres),
    studios: toArray(detailRows.Studios),
    producers: toArray(detailRows.Producers),
    premiered: firstOrNull(detailRows.Premiered),
    aired: firstOrNull(airedText),
    status: firstOrNull(detailRows.Status),
    duration: minutes ? `${minutes[1]}m` : null,
    malScore,
    relations,
  };
};

export const getAnikotoEpisodes = async ({ animeId } = {}) => {
  const { slug, url, $ } = await fetchWatchPage(animeId);
  const numericId = readNumericId($);

  const episodes = numericId ? parseEpisodes(load(await fetchEpisodeListHtml(numericId, url))) : [];

  // Same keys as hianime /anime/:animeId/episodes, plus the title that /play shows; token/flags stay internal.
  return {
    source: url,
    id: slug,
    title: $('#w-info h1.title.d-title').first().text().trim() || null,
    totalEpisodes: episodes.length,
    episodes: episodes.map(({ episode, episodeId, title }) => ({ episode, episodeId, title })),
  };
};

// Studios and producers, in the shape of hianime /anime/:animeId/artists.
export const parseArtists = ($) => {
  const { Studios, Producers } = parseAnimeDetails($).detailRows;
  const studios = toArray(Studios).map((name) => ({ name, kind: 'studio' }));
  const producers = toArray(Producers).map((name) => ({ name, kind: 'producer' }));
  return { artists: [...studios, ...producers], company: studios[0] ?? null };
};

export const getAnikotoArtists = async ({ animeId } = {}) => {
  const { url, $ } = await fetchWatchPage(animeId);
  return { source: url, ...parseArtists($) };
};
