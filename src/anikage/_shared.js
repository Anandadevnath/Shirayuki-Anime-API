import { axios } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { decodeSvelteKitData } from '../animex/_shared.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const ANIKAGE_BASE_URL = 'https://anikage.cc';
// Media proxy of the site (PUBLIC_PROXY_URL in anikage.cc/_app/env.js).
export const ANIKAGE_MEDIA_URL = 'https://og.bakayaro.live';

// The media host answers 403 "forbidden origin" without one of these two.
const HEADERS = { 'User-Agent': DEFAULT_UA, Origin: ANIKAGE_BASE_URL, Referer: `${ANIKAGE_BASE_URL}/` };

export const httpError = (message, status = 502) => Object.assign(new Error(message), { status });

const get = async (path, options) => {
  const res = await axios.get(`${ANIKAGE_BASE_URL}${path}`, {
    proxy: false,
    timeout: 20000,
    validateStatus: () => true,
    headers: HEADERS,
    ...options,
  });
  if (res.status === 404) throw notFound('Not found on anikage');
  if (res.status !== 200) {
    throw httpError(`anikage responded ${res.status} for ${path}`, res.status === 429 ? 429 : 502);
  }
  return res.data;
};

export const apiGet = (path, params) => get(`/api/media/anime${path}`, { params });

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // path -> promise

// Most endpoints of a title need the same upstream answer and upstream allows only
// 60 requests per minute, so requests for one path share it. A failure is not kept.
export const sharedGet = (path) => {
  if (!shared.has(path)) {
    const request = apiGet(path);
    shared.set(path, request);
    request.then(
      () => setTimeout(() => shared.delete(path), SHARED_TTL_MS).unref(),
      () => shared.delete(path),
    );
  }
  return shared.get(path);
};

// SvelteKit page data: one JSON document per line, the page itself first and
// then a chunk for each value that the page loads later.
export const pageData = async (path) => {
  const text = await get(`${path}/__data.json`, { responseType: 'text', transformResponse: (body) => body });
  const [page, ...chunks] = text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  return {
    page: decodeSvelteKitData(page.nodes?.findLast((node) => node?.data)) || {},
    chunks: chunks.map(decodeSvelteKitData).filter(Boolean),
  };
};

export const mediaGet = (url, options) =>
  axios.get(url, {
    proxy: false,
    timeout: 30000,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: HEADERS,
    ...options,
  });

// Upstream gives bare tokens, which the site's player puts under /stream/.
export const mediaUrl = (token) => new URL(token, `${ANIKAGE_MEDIA_URL}/stream/`).toString();

export const isMediaUrl = (value) => {
  try {
    const { origin, pathname } = new URL(value);
    return origin === ANIKAGE_MEDIA_URL && /^\/(stream|m3u8|hls)\//.test(pathname);
  } catch {
    return false;
  }
};

// Listings give the cover as an object, relations and recommendations as a string.
export const mapMedia = (m) => ({
  id: m.slug,
  title: m.title?.english || m.title?.romaji || null,
  jname: m.title?.romaji || null,
  poster: m.coverImage?.extraLarge || m.coverImage?.large || (typeof m.coverImage === 'string' ? m.coverImage : null),
  banner: m.bannerImage || null,
  description: m.description || null,
  type: m.format || null,
  score: m.averageScore ?? 0,
  // 0 means that there is no sub or no dub. Unaired titles come with another season's counts.
  episodes: m.status === 'NOT_YET_RELEASED' ? {} : { sub: m.subCount || null, dub: m.dubCount || null },
});
