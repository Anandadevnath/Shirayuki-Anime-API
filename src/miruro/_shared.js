import { gunzipSync } from 'node:zlib';
import { axios } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const MIRURO_BASE_URL = 'https://www.miruro.cx';

// Cloudflare answers 403 to requests without the three Sec-Fetch headers.
const HEADERS = {
  'User-Agent': DEFAULT_UA,
  Accept: 'application/json',
  Referer: `${MIRURO_BASE_URL}/`,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

export const httpError = (message, status = 502) => Object.assign(new Error(message), { status });

// Answers are gzipped JSON, XORed with this fixed key from the site's API client.
const BODY_KEY = Buffer.from('miruro/catalog');
const decodeBody = (body) => JSON.parse(gunzipSync(Buffer.from(body).map((byte, i) => byte ^ BODY_KEY[i % BODY_KEY.length])));

const apiGet = async (path) => {
  try {
    // Not axios: Cloudflare answers 403 to it even with the same headers.
    const res = await fetch(`${MIRURO_BASE_URL}/api/v1${path}`, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
    if (res.status === 404) throw notFound('Not found on miruro');
    if (res.status !== 200) throw httpError(`miruro responded ${res.status} for ${path}`, res.status === 429 ? 429 : 502);
    return decodeBody(await res.arrayBuffer());
  } catch (error) {
    if (error.status) throw error;
    // /play never answers for some episodes that have no stream yet.
    if (error.name === 'TimeoutError') throw httpError('miruro did not answer in time', 504);
    throw httpError(`miruro request failed: ${error.message}`);
  }
};

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // path -> promise

// Most endpoints of a title need the same upstream answer, so requests for one
// path share it. A failure is not kept.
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

// The stream hosts check Referer, and some also Origin, against the embedding site.
export const mediaGet = (url, referer, options) =>
  axios.get(url, {
    proxy: false,
    timeout: 30000,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: referer, Origin: new URL(referer).origin },
    ...options,
  });

// The public id is the AniList id, because upstream has replaced its own ids before.
// The few titles without one keep upstream's id.
export const mapMedia = (m) => ({
  id: m.external_ids?.anilist?.[0] || m.id,
  title: m.title?.english || m.title?.romaji || null,
  jname: m.title?.romaji || null,
  poster: m.cover_url || null,
  banner: m.banner_url || null,
  description: m.description || null,
  type: m.format || null,
  score: m.average_score ?? 0,
  // 0 means that there is no sub or no dub.
  episodes: { sub: m.episode_counts?.sub || null, dub: m.episode_counts?.dub || null },
});
