import { animeSlug, pageGet, parseCard, scoreOf } from '../_shared.js';
import { fetchCast } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { notFound, statusLabel, toArtists, toCard } from '../../utils/anime-shape.js';

const fetchAnimePage = async (animeId) => {
  const $ = await pageGet(`/anime/${encodeURIComponent(animeId)}/`);
  if (!$('h1.entry-title').length) throw notFound(`Anime "${animeId}" not found on animotvslash`);
  return $;
};

const names = ($, selector) => $(selector).map((_, el) => $(el).text().trim()).get().filter(Boolean);

// The "Label: value" rows of the info box.
const readInfo = ($) =>
  Object.fromEntries(
    $('.spe > span')
      .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter((row) => row.includes(':'))
      .map((row) => [row.slice(0, row.indexOf(':')).toLowerCase(), row.slice(row.indexOf(':') + 1).trim()]),
  );

const splitNames = (text) => (text || '').split(',').map((name) => name.trim()).filter(Boolean);

// Oldest first: { episode, url, title }.
export const fetchEpisodes = async (animeId) => {
  const $ = await fetchAnimePage(animeId);
  return $('.eplister li')
    .map((_, el) => ({
      // A movie or a special can have a word here instead of a number.
      episode: Number.parseFloat($(el).find('.epl-num').text()) || null,
      url: $(el).find('a').attr('href'),
      title: $(el).find('.epl-title').text().trim(),
    }))
    .get()
    .reverse()
    .map((entry, i) => ({ ...entry, episode: entry.episode ?? i + 1 }));
};

// The site shows no AniList id, but the embeds of an episode are named by it.
const readAnilistId = async (animeId) => {
  const [first] = await fetchEpisodes(animeId);
  if (!first) return null;
  return (await fetchEmbeds(first.url)).anilistId;
};

const MEGAPLAY_RE = /^https:\/\/megaplay\.buzz\/stream\//;
// The site's own player: https://animotvslash.ru/watch/<AniList id>/<episode>?lang=sub
const OWN_PLAYER_RE = /^https:\/\/animotvslash\.ru\/watch\/(\d+)\/(\d+)\?lang=(sub|dub)/;

// The megaplay servers of an episode page, and the AniList id that its embeds carry.
// The other servers are iframes of sites that give no plain stream.
export const fetchEmbeds = async (url) => {
  const $ = await pageGet(new URL(url).pathname);
  const servers = { sub: [], dub: [] };
  const own = {};
  let anilistId = null;
  $('select option').each((_, el) => {
    const html = Buffer.from($(el).attr('value') || '', 'base64').toString('utf8');
    const embed = html.match(/src="([^"]+)"/)?.[1] || '';
    const [, id, episode, lang] = embed.match(OWN_PLAYER_RE) || [];
    if (id) own[lang] = `https://megaplay.buzz/stream/ani/${id}/${episode}/${lang}`;
    anilistId ??= Number(id ?? embed.match(/\/ani\/(\d+)\//)?.[1]) || null;
    if (!MEGAPLAY_RE.test(embed)) return;
    const category = embed.endsWith('/dub') ? 'dub' : 'sub';
    // Labels look like "SoftSub -HD4".
    const name = $(el).text().match(/HD\d+/)?.[0] || 'MegaPlay';
    servers[category].push({ name, serverId: name.toLowerCase(), category, embed });
  });
  // The newest episodes list the site's own player before megaplay, which names episodes the same way.
  for (const [category, embed] of Object.entries(own)) {
    if (!servers[category].length) servers[category].push({ name: 'MegaPlay', serverId: 'megaplay', category, embed });
  }
  return { servers, anilistId };
};

const titleOf = ($) => $('h1.entry-title').first().text().trim();

// Same keys/order as hianime /anime/:animeId.
export const getAnimotvslashDetails = async ({ animeId }) => {
  const $ = await fetchAnimePage(animeId);
  const info = readInfo($);
  const episodes = $('.eplister li').length;
  const card = $('.thumb img').first();
  return {
    id: animeId,
    title: titleOf($),
    alias: $('.alter').first().text().trim() || null,
    poster: card.attr('src') || null,
    description: $('[itemprop="description"]').first().text().trim() || null,
    type: info.type || null,
    rating: scoreOf($('.rating strong').first().text()),
    // The page lists episodes without saying which ones have a dub.
    episodes: { sub: episodes || null, dub: null },
    genres: names($, '.genxed a'),
    studios: splitNames(info.studio),
    premiered: info.season || null,
    aired: info.released || null,
    status: { completed: 'Finished Airing', ongoing: 'Currently Airing', upcoming: 'Not yet aired' }[
      info.status?.toLowerCase()
    ] ?? statusLabel(info.status),
    duration: info.duration || null,
  };
};

export const getAnimotvslashEpisodes = async ({ animeId }) => {
  const [$, list] = await Promise.all([fetchAnimePage(animeId), fetchEpisodes(animeId)]);
  const title = titleOf($);
  const episodes = list.map(({ episode, title: name }) => ({
    episode,
    episodeId: String(episode),
    // Unnamed episodes come as "<anime> Episode N", which only repeats `episode`.
    title: /episode\s+[\d.]+$/i.test(name) ? null : name || null,
  }));
  return { id: animeId, title, totalEpisodes: episodes.length, episodes };
};

export const getAnimotvslashCharacters = async ({ animeId, limit }) => ({
  id: animeId,
  ...(await fetchCast({ id: await requireAnilistId(animeId) }, limit)),
});

const requireAnilistId = async (animeId) => {
  const id = await readAnilistId(animeId);
  if (!id) throw notFound(`animotvslash gives no AniList id for "${animeId}"`);
  return id;
};

export const getAnimotvslashArt = async ({ animeId, charactersLimit = 24 }) => {
  const $ = await fetchAnimePage(animeId);
  const { artists, company } = toArtists(splitNames(readInfo($).studio));
  const cast = await requireAnilistId(animeId)
    .then((id) => fetchCast({ id }, charactersLimit))
    .catch(() => ({ total: 0, characters: [] }));
  return {
    anime: { id: animeId, title: titleOf($) },
    artists,
    characters: cast.characters,
    charactersTotal: cast.total,
    company,
  };
};

export const getAnimotvslashIds = async ({ animeId }) => ({
  id: animeId,
  ...(await getExternalIds({ anilistId: await requireAnilistId(animeId) })),
});

// The "More like this" box.
export const getAnimotvslashRecommendations = async ({ animeId }) => {
  const $ = await fetchAnimePage(animeId);
  const cards = $('.ts-recommended-below article.bs').get().map((el) => parseCard($, el));
  return { id: animeId, recommendations: cards.filter(({ id }) => id && id !== animeSlug(`/anime/${animeId}`)).map(toCard) };
};
