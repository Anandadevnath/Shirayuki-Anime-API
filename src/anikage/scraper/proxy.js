import { ANIKAGE_BASE_URL, httpError, isMediaUrl, mediaGet } from '../_shared.js';
import { isTransportStream, looksLikePlaylist, rewritePlaylist } from '../../hianime/scraper/proxy.js';

// Some servers give one multi-audio playlist for sub and dub alike, with Japanese
// as the default track, so a dub has to switch the default to English.
export const hasEnglishAudio = (playlist) => /^#EXT-X-MEDIA:TYPE=AUDIO.*LANGUAGE="en/m.test(playlist);

export const preferEnglishAudio = (playlist) => {
  if (!hasEnglishAudio(playlist)) return playlist;
  let found = false;
  return playlist.replace(/^#EXT-X-MEDIA:TYPE=AUDIO.*$/gm, (line) => {
    const isDefault = !found && /LANGUAGE="en/.test(line);
    found ||= isDefault;
    // Both attributes are optional, so replace them instead of editing their values.
    return `${line.replace(/,(DEFAULT|AUTOSELECT)=(YES|NO)/g, '')},DEFAULT=${isDefault ? 'YES' : 'NO'},AUTOSELECT=YES`;
  });
};

export const proxyAnikageStream = async ({ url, audio, basePath }) => {
  // Keeps the proxy from being an open relay.
  if (!isMediaUrl(url)) throw httpError('Requested url is not an anikage stream url', 403);

  const upstream = await mediaGet(url, { responseType: 'arraybuffer' });
  if (upstream.status !== 200) {
    throw httpError(`Upstream responded with ${upstream.status}`, upstream.status >= 400 && upstream.status !== 403 ? upstream.status : 502);
  }

  const contentType = upstream.headers['content-type'] || '';
  const body = Buffer.from(upstream.data);
  if (looksLikePlaylist(url, contentType, body)) {
    const text = body.toString('utf-8');
    return {
      body: rewritePlaylist(audio === 'en' ? preferEnglishAudio(text) : text, url, `${ANIKAGE_BASE_URL}/`, basePath),
      contentType: 'application/vnd.apple.mpegurl',
    };
  }
  // Segments are MPEG-TS sent as image/jpeg.
  return { body, contentType: isTransportStream(body) ? 'video/mp2t' : contentType || 'application/octet-stream' };
};
