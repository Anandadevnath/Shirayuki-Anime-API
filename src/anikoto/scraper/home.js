import { load } from '../../utils/scrapper-deps.js';
import { ANIKOTO_BASE_URL, pageGet } from '../_shared.js';

const digits = (value) => {
  const n = Number(String(value || '').replace(/\D/g, ''));
  return Number.isFinite(n) ? n : null;
};

// "https://anikototv.to/watch/naruto-eybxz/ep-1" -> "naruto-eybxz", the id every endpoint takes.
const slugFromHref = (href) => href?.match(/\/watch\/([^/?#]+)/)?.[1] ?? null;

// Card fields shared by every list, in hianime's key order.
const baseCard = ($, card, { href, type, episodes }) => {
  const titleEl = card.find('.name.d-title, .d-title').first();
  const img = card.find('img').first();
  return {
    id: slugFromHref(href),
    title: titleEl.text().trim() || img.attr('alt') || null,
    jname: titleEl.attr('data-jp') || null,
    poster: img.attr('src') || null,
    type: type || null,
    episodes,
  };
};

// Grid card (.ani.items .item): home rows, search results, etc.
export const parseGridCard = ($) => (_, el) => {
  const card = $(el);
  const left = card.find('.meta .inner .left, .meta .left');
  const ep = (sel) => digits(left.find(sel).text());
  return baseCard($, card, {
    href: card.find('a[href*="/watch/"]').first().attr('href'),
    type: card.find('.meta .right').text().trim(),
    episodes: { sub: ep('.ep-status.sub'), dub: ep('.ep-status.dub') },
  });
};

// .top-tables card: the <a class="item"> is the link; the ep counts sit in a .dot too.
const parseTopTableCard = ($) => (_, el) => {
  const card = $(el);
  const epWrap = card.find('.ep-wrap');
  const dots = card.find('.meta .dot').not('.ep-wrap').map((__, d) => $(d).text().trim()).get();
  return baseCard($, card, {
    href: card.attr('href') || card.find('a[href*="/watch/"]').first().attr('href'),
    type: dots.find((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d)),
    episodes: { sub: digits(epWrap.find('.ep-status.sub').text()), dub: digits(epWrap.find('.ep-status.dub').text()) },
  });
};

// Ranked item in the #top-anime sidebar (Day/Week/Month tabs).
const parseTopAnimeCard = ($) => (_, el) => {
  const card = $(el);
  const rank = (card.attr('class') || '').match(/rank(\d+)/);
  return {
    rank: rank ? Number(rank[1]) : null,
    ...baseCard($, card, {
      href: card.attr('href') || card.find('a[href*="/watch/"]').first().attr('href'),
      type: card.find('.tx .meta .dot').not('.ep-wrap').first().text().trim(),
      episodes: {
        sub: digits(card.find('.tx .ep-status.sub').text()),
        dub: digits(card.find('.tx .ep-status.dub').text()),
      },
    }),
  };
};

// #hotest hero carousel slides; each .ak-detail span is keyed by its icon.
const parseSpotlight = ($) =>
  $('#hotest .swiper-slide')
    .map((_, el) => {
      const slide = $(el);
      return {
        id: slugFromHref(slide.find('.ak-btns a.btn').attr('href')),
        title: slide.find('.ak-title').text().trim() || null,
        jname: slide.find('.ak-title').attr('data-jp') || null,
        banner: slide.find('.cover img').attr('src') || null,
        type: slide.find('.ak-detail .it').has('i[class*="play"]').text().trim() || null,
        description: slide.find('.ak-desc').text().trim() || null,
      };
    })
    .get();

// Same buckets as hianime's home: spotlight, trending, featured, topViewed, sections.
export const getAnikotoHomePage = async () => {
  const $ = load(await pageGet(`${ANIKOTO_BASE_URL}/home`, `${ANIKOTO_BASE_URL}/home`));

  const topTables = {};
  $('.top-tables section.top-table').each((_, sec) => {
    const name = ($(sec).attr('data-name') || '').trim();
    if (name) topTables[name] = $(sec).find('.item').map(parseTopTableCard($)).get();
  });

  const topViewed = {};
  $('#top-anime .tab-content').each((_, pane) => {
    const name = ($(pane).attr('data-name') || '').trim();
    if (name) topViewed[name] = $(pane).find('.item').map(parseTopAnimeCard($)).get();
  });

  return {
    source: `${ANIKOTO_BASE_URL}/home`,
    spotlight: parseSpotlight($),
    // anikoto has no trending row; its "day" ranking is the closest match.
    trending: (topViewed.day || []).map(({ rank, id, title, jname, poster }) => ({ rank, id, title, jname, poster })),
    featured: {
      'New Release': topTables['new-release'] || [],
      'Recently Added': topTables['new-added'] || [],
      'Latest Completed': topTables.completed || [],
    },
    topViewed: { day: topViewed.day || [], week: topViewed.week || [], month: topViewed.month || [] },
    sections: {
      'Latest Episode': $('#recent-update .ani.items .item').map(parseGridCard($)).get(),
      'Top Upcoming': $('#upcoming-anime .ani.items .item').map(parseGridCard($)).get(),
    },
  };
};
