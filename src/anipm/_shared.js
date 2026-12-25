import { axios } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const ANIPM_BASE_URL = 'https://anipm.pk';

export const apiGet = async (path, params) => {
  const res = await axios.get(`${ANIPM_BASE_URL}/api/anime${path}`, {
    params,
    proxy: false,
    timeout: 20000,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: `${ANIPM_BASE_URL}/` },
  });
  if (res.status === 404) throw notFound('Not found on anipm');
  if (res.status !== 200) {
    throw Object.assign(new Error(`anipm responded ${res.status} for ${path}`), {
      status: res.status === 429 ? 429 : 502,
    });
  }
  return res.data;
};

// Images come as paths of the site.
export const absolute = (path) => (path ? new URL(path, ANIPM_BASE_URL).href : null);

export const mapMedia = (m) => ({
  // Titles that are not out yet have no page, so no id.
  id: m.routeId ?? null,
  title: m.title || null,
  jname: m.romaji || null,
  poster: absolute(m.poster),
  banner: absolute(m.banner),
  description: m.synopsis || null,
  type: m.type || null,
  score: Math.round((m.score || 0) * 10),
  year: m.year ?? null,
  startDate: m.startDate,
  episodes: { sub: m.subCount || null, dub: m.dubCount || null, total: m.episodeCount || null },
});
