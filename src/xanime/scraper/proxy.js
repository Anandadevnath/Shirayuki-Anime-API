import { axios } from '../../utils/scrapper-deps.js';
import { badRequest } from '../../utils/anime-shape.js';
import { DEFAULT_UA } from '../../hianime/scraper/_shared.js';
import { isTransportStream, looksLikePlaylist, rewritePlaylist } from '../../hianime/scraper/proxy.js';
import { XANIME_BASE_URL } from '../_shared.js';

// The site's own media hosts: xanivsrc1.org, xanivsrc2.org and so on.
const MEDIA_URL_RE = /^https:\/\/xanivsrc\d+\.org\/media\//;

export const isMediaUrl = (url) => MEDIA_URL_RE.test(url || '');

export const mediaGet = (url, options = {}) =>
  axios.get(url, {
    proxy: false,
    timeout: 30000,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: { 'User-Agent': DEFAULT_UA, Referer: `${XANIME_BASE_URL}/` },
    ...options,
  });

export const proxyXanimeStream = async ({ url, basePath }) => {
  if (!isMediaUrl(url)) throw Object.assign(badRequest('Requested host is not allowed'), { status: 403 });
  const upstream = await mediaGet(url, { responseType: 'arraybuffer' });
  if (upstream.status !== 200) {
    throw Object.assign(new Error(`Upstream responded with ${upstream.status}`), {
      status: upstream.status === 404 ? 404 : 502,
    });
  }
  const contentType = upstream.headers['content-type'] || '';
  const body = Buffer.from(upstream.data);
  if (looksLikePlaylist(url, contentType, body)) {
    return {
      body: rewritePlaylist(body.toString('utf-8'), url, `${XANIME_BASE_URL}/`, basePath),
      contentType: 'application/vnd.apple.mpegurl',
    };
  }
  // Segments are MPEG-TS named .gif, .css and so on.
  return { body, contentType: isTransportStream(body) ? 'video/mp2t' : contentType || 'application/octet-stream' };
};
