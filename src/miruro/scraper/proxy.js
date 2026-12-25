import { httpError, mediaGet } from '../_shared.js';
import { toVtt } from './subtitles.js';
import { preferEnglishAudio } from '../../anikage/scraper/proxy.js';
import { isTransportStream, looksLikePlaylist, rewritePlaylist } from '../../hianime/scraper/proxy.js';

// The stream hosts rotate, so the proxy only allows the ones that upstream or an
// already allowed playlist named. This keeps it from being an open relay.
const knownHosts = new Set();

const hostOf = (url) => {
  try {
    const { protocol, host } = new URL(url);
    return protocol === 'https:' ? host : null;
  } catch {
    return null;
  }
};

export const allowHost = (url) => {
  const host = hostOf(url);
  if (host) knownHosts.add(host);
};

const allowChildren = (playlist, playlistUrl) => {
  for (const line of playlist.split('\n').map((l) => l.trim())) {
    // Audio playlists and keys are in a URI attribute.
    const uri = line.startsWith('#') ? line.match(/URI="([^"]+)"/)?.[1] : line;
    if (uri && URL.canParse(uri, playlistUrl)) allowHost(new URL(uri, playlistUrl));
  }
};

export const proxyMiruroStream = async ({ url, referer, audio, basePath }) => {
  if (!knownHosts.has(hostOf(url))) throw httpError('Requested host is not a known miruro stream host', 403);
  if (!URL.canParse(referer)) throw httpError('ref query parameter must be a url', 400);

  const upstream = await mediaGet(url, referer, { responseType: 'arraybuffer' });
  if (upstream.status !== 200) {
    throw httpError(`Upstream responded with ${upstream.status}`, upstream.status >= 400 && upstream.status !== 403 ? upstream.status : 502);
  }

  const contentType = upstream.headers['content-type'] || '';
  const body = Buffer.from(upstream.data);
  if (looksLikePlaylist(url, contentType, body)) {
    const text = body.toString('utf-8');
    allowChildren(text, url);
    return {
      body: rewritePlaylist(audio === 'en' ? preferEnglishAudio(text) : text, url, referer, basePath),
      contentType: 'application/vnd.apple.mpegurl',
    };
  }
  // Segments are MPEG-TS sent as image/jpeg and other types.
  if (isTransportStream(body)) return { body, contentType: 'video/mp2t' };
  const vtt = toVtt(body);
  if (vtt !== null) return { body: vtt, contentType: 'text/vtt; charset=utf-8' };
  return { body, contentType: contentType || 'application/octet-stream' };
};
