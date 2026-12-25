import { proxyStream } from '../scraper/proxy.js';
import { createProxyController } from '../../utils/controller.js';

export const reanimeProxyController = createProxyController((url, c) => {
  const { ref, key, audio } = c.req.query();
  return proxyStream({
    url,
    referer: ref,
    basePath: '/api/v2/reanime/proxy',
    // The 32-byte WASM playlist key, base64-encoded in the query string.
    playlistKey: key ? Buffer.from(key, 'base64') : null,
    // Preferred audio language (e.g. "eng" for dub); validated as a short code.
    audio: /^[a-z]{2,3}$/i.test(audio || '') ? audio : null,
  });
});
