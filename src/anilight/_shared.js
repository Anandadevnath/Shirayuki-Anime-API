import { axios } from '../utils/scrapper-deps.js';
import { notFound } from '../utils/anime-shape.js';
import { DEFAULT_UA } from '../hianime/scraper/_shared.js';

export const ANILIGHT_BASE_URL = 'https://anilight.live';
const ANILIGHT_API_URL = 'https://api.anilight.live/api';

export const apiGet = async (path, params) => {
  const res = await axios.get(`${ANILIGHT_API_URL}${path}`, {
    params,
    proxy: false,
    timeout: 20000,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Origin: ANILIGHT_BASE_URL, Referer: `${ANILIGHT_BASE_URL}/` },
  });
  if (res.status === 404) throw notFound('Not found on anilight');
  if (res.status !== 200) {
    throw Object.assign(new Error(`anilight responded ${res.status} for ${path}`), {
      status: res.status === 429 ? 429 : 502,
    });
  }
  return res.data;
};

export const mapMedia = (m) => ({
  id: m.slug,
  title: m.title?.english || m.title?.romaji || null,
  jname: m.title?.romaji || null,
  poster: m.coverImage?.extraLarge || m.coverImage?.large || null,
  banner: m.bannerImage || null,
  description: m.description || null,
  type: m.format || null,
  score: m.averageScore ?? 0,
  year: m.seasonYear ?? m.startDate?.year ?? null,
  startDate: m.startDate,
  // 0 means that there is no sub or no dub.
  episodes: { sub: m.subEpisodes || null, dub: m.dubEpisodes || null, total: m.episodes || null },
});
