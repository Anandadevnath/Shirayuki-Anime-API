import { PLAYER_PAGE_HTML } from '../ui/generic-player.js';
import { getPublicUrl } from './request-origin.js';

// A browser tab that opens a proxied playlist directly (Accept: text/html) gets a page that plays it
// with hls.js. Real HLS clients get the raw playlist and segments.
export const addProxyRoutes = (router, controller) => {
  router.get('/proxy', (c) => {
    if ((c.req.header('accept') || '').includes('text/html')) {
      c.header('Cache-Control', 'no-store');
      return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
    }
    return controller(c);
  });
  router.get('/proxy/*', controller);
};
