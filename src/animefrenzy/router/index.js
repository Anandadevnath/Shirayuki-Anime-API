import { Hono } from 'hono';
import {
  animefrenzyHomeController,
  animefrenzySearchController,
  animefrenzySearchSuggestionController,
  animefrenzyAnimeController,
  animefrenzyEpisodesController,
  animefrenzySeasonsController,
  animefrenzyCharactersController,
  animefrenzyArtController,
  animefrenzyIdsController,
  animefrenzyEpisodeServersController,
  animefrenzyEpisodeSourcesController,
  animefrenzyProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', animefrenzyHomeController);
router.get('/search', animefrenzySearchController);
router.get('/search/suggestion', animefrenzySearchSuggestionController);
router.get('/anime/:animeId', animefrenzyAnimeController);
router.get('/anime/:animeId/episodes', animefrenzyEpisodesController);
router.get('/anime/:animeId/seasons', animefrenzySeasonsController);
router.get('/anime/:animeId/characters', animefrenzyCharactersController);
router.get('/anime/:animeId/art', animefrenzyArtController);
router.get('/anime/:animeId/ids', animefrenzyIdsController);
router.get('/episode/servers', animefrenzyEpisodeServersController);
router.get('/episode/sources', animefrenzyEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return animefrenzyProxyController(c);
});
router.get('/proxy/*', animefrenzyProxyController);

export default router;
