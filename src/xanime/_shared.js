import { axios, load } from '../utils/scrapper-deps.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const XANIME_BASE_URL = 'https://xanime.me';

const SHARED_TTL_MS = 60 * 1000;
const shared = new Map(); // path -> promise

const fetchPage = async (path) => {
  const res = await axios.get(`${XANIME_BASE_URL}${path}`, {
    proxy: false,
    timeout: 20000,
    responseType: 'text',
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: `${XANIME_BASE_URL}/` },
  });
  if (res.status !== 200) {
    throw Object.assign(new Error(`xanime responded ${res.status} for ${path}`), {
      status: [404, 429].includes(res.status) ? res.status : 502,
    });
  }
  return load(res.data);
};

// Most endpoints of a title need the same page, so requests for one path share it.
// A failure is not kept.
export const pageGet = (path) => {
  if (!shared.has(path)) {
    const request = fetchPage(path);
    shared.set(path, request);
    request.then(
      () => setTimeout(() => shared.delete(path), SHARED_TTL_MS).unref(),
      () => shared.delete(path),
    );
  }
  return shared.get(path);
};

export const absolute = (path) => (path ? new URL(path, XANIME_BASE_URL).href : null);

// "/title/88514-one-piece" -> "88514-one-piece"; null for an episode link.
export const titleId = (href) => String(href || '').match(/^\/title\/(\d+-[^/?#]+)$/)?.[1] ?? null;

const count = ($el, icon) => Number($el.find(`i[name="${icon}"]`).first().next().text().trim()) || null;

export const episodeCounts = ($el) => ({ sub: count($el, 'closed-captioning'), dub: count($el, 'microphone') });
