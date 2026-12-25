import { axios } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const NEXUS_BASE_URL = 'https://anime.nexus';
const NEXUS_API_URL = 'https://api.anime.nexus/api/anime';
const NEXUS_IMAGE_URL = 'https://anime.delivery';

// The answer is { data, meta }. Array params are sent as `name[]=value`.
export const apiGet = async (path, params) => {
  const res = await axios.get(`${NEXUS_API_URL}${path}`, {
    params,
    proxy: false,
    timeout: 20000,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Origin: NEXUS_BASE_URL, Referer: `${NEXUS_BASE_URL}/` },
  });
  if (res.status === 404) throw notFound('Not found on anime.nexus');
  if (res.status !== 200) {
    throw Object.assign(new Error(`anime.nexus responded ${res.status} for ${path}`), {
      status: res.status === 429 ? 429 : 502,
    });
  }
  return res.data;
};

const image = (resized, size) => (resized?.[size] ? `${NEXUS_IMAGE_URL}${resized[size]}` : null);

// "2024-07-03" -> { year, month, day }
export const parseDate = (date) => {
  const [year, month, day] = String(date || '').split('-').map(Number);
  return year ? { year, month, day } : null;
};

export const mapMedia = (m) => ({
  id: m.id,
  title: m.name || null,
  jname: m.name_alt || null,
  poster: image(m.poster?.resized, '480x720'),
  banner: image(m.background?.resized, '1920x1080'),
  description: m.description || null,
  type: m.type || null,
  startDate: parseDate(m.release_date),
  // Upstream shows no sub or dub counts on its cards, only the planned total.
  episodes: { total: m.episode_count || null },
});
