import { axios } from '../utils/scrapper-deps.js';

export const ANIKOTO_BASE_URL = 'https://anikototv.to';
export const MEGAPLAY_BASE_URL = 'https://megaplay.buzz';
export const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const pageHeaders = (referer) => ({
  'User-Agent': DEFAULT_UA,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  Referer: referer || `${ANIKOTO_BASE_URL}/`,
});

const ajaxHeaders = (referer) => ({
  'User-Agent': DEFAULT_UA,
  Accept: 'application/json, text/javascript, */*; q=0.01',
  'X-Requested-With': 'XMLHttpRequest',
  Referer: referer || `${ANIKOTO_BASE_URL}/`,
});

// Upstream escapes titles twice ("Panty &amp;amp; Stocking"), so undo one level.
const unescapeOnce = (html) => html.replace(/&amp;(#?\w+;)/g, '&$1');

export const pageGet = async (url, referer) => {
  const { data } = await axios.get(url, {
    proxy: false,
    timeout: 25000,
    maxRedirects: 5,
    headers: pageHeaders(referer),
  });
  return unescapeOnce(data);
};

export const ajaxGet = async (path, referer) => {
  const { data } = await axios.get(`${ANIKOTO_BASE_URL}${path}`, {
    proxy: false,
    timeout: 20000,
    headers: ajaxHeaders(referer),
  });
  return data;
};

// HTML fragment of an ajax answer; upstream sends `result: false` when it has none.
export const fragmentGet = async (path, referer) => {
  const { result } = await ajaxGet(path, referer);
  return unescapeOnce(result || '');
};

export const normalizeCategory = (category) => {
  const value = String(category || 'sub').toLowerCase().trim();
  return value === 'dub' || value === 'd' ? 'dub' : 'sub';
};

export const buildWatchUrl = (slug) => `${ANIKOTO_BASE_URL}/watch/${slug}`;