import { axios } from '../utils/scrapper-deps.js';
import { badRequest, notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const ANIMEFRENZY_BASE_URL = 'https://animefrenzy.cc';

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // path -> promise

const get = async (path) => {
  const res = await axios.get(`${ANIMEFRENZY_BASE_URL}${path}`, {
    proxy: false,
    timeout: 20000,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: `${ANIMEFRENZY_BASE_URL}/` },
  });
  if (res.status === 404) throw notFound('Not found on animefrenzy');
  if (res.status !== 200) {
    throw Object.assign(new Error(`animefrenzy responded ${res.status} for ${path}`), {
      status: res.status === 429 ? 429 : 502,
    });
  }
  return res.data;
};

// Most endpoints of a title need the same page, so requests for one path share it.
// A failure is not kept.
export const sharedGet = (path) => {
  if (!shared.has(path)) {
    const request = get(path);
    shared.set(path, request);
    request.then(
      () => setTimeout(() => shared.delete(path), SHARED_TTL_MS).unref(),
      () => shared.delete(path),
    );
  }
  return shared.get(path);
};

// Ids are AniList ids.
export const parseId = (animeId) => {
  if (!/^\d+$/.test(String(animeId || ''))) throw badRequest('animeId must be a number (the AniList id)');
  return Number(animeId);
};

// The page data that Next.js streams inside script tags.
const pageData = (html) =>
  [...String(html).matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map(([, chunk]) => JSON.parse(chunk))
    .join('');

// The first value stored under `key` in the page data, or null.
export const readValue = (html, key) => {
  const data = pageData(html);
  const start = data.search(new RegExp(`"${key}":[{[]`));
  if (start < 0) return null;
  const from = start + key.length + 3;
  let depth = 0;
  let inString = false;
  for (let i = from; i < data.length; i++) {
    const char = data[i];
    if (inString) {
      if (char === '\\') i++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{' || char === '[') depth++;
    else if ((char === '}' || char === ']') && --depth === 0) return JSON.parse(data.slice(from, i + 1));
  }
  return null;
};

export const mapMedia = (m) => ({
  id: String(m.id),
  title: m.title_english || m.title?.english || m.title?.romaji || (typeof m.title === 'string' ? m.title : null),
  jname: m.title?.romaji || (typeof m.title === 'string' ? m.title : null),
  poster: m.coverImage?.extraLarge || m.coverImage?.large || m.images?.jpg?.large_image_url || null,
  banner: m.bannerImage || null,
  description: m.description || null,
  type: m.format || m.type || null,
  // Upstream shows no sub or dub counts on its cards, only the planned total.
  episodes: { total: m.episodes || null },
});
