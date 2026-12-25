import { Hono } from 'hono';
import {
  xanimeHomeController,
  xanimeBrowseController,
  xanimeScheduleController,
  xanimeGenreController,
  xanimeSearchController,
  xanimeSearchSuggestionController,
  xanimeAnimeController,
  xanimeEpisodesController,
  xanimeCharactersController,
  xanimeArtController,
  xanimeIdsController,
  xanimeEpisodeServersController,
  xanimeEpisodeSourcesController,
  xanimeProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', xanimeHomeController);
router.get('/schedule', xanimeScheduleController);
router.get('/browse/:category', xanimeBrowseController);
router.get('/genre/:genre', xanimeGenreController);
router.get('/search', xanimeSearchController);
router.get('/search/suggestion', xanimeSearchSuggestionController);
router.get('/anime/:animeId', xanimeAnimeController);
router.get('/anime/:animeId/episodes', xanimeEpisodesController);
router.get('/anime/:animeId/characters', xanimeCharactersController);
router.get('/anime/:animeId/art', xanimeArtController);
router.get('/anime/:animeId/ids', xanimeIdsController);
router.get('/episode/servers', xanimeEpisodeServersController);
router.get('/episode/sources', xanimeEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return xanimeProxyController(c);
});
router.get('/proxy/*', xanimeProxyController);

export default router;
