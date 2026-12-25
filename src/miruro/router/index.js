import { Hono } from 'hono';
import {
  miruroHomeController,
  miruroBrowseController,
  miruroScheduleController,
  miruroGenreController,
  miruroSearchController,
  miruroSearchSuggestionController,
  miruroAnimeController,
  miruroEpisodesController,
  miruroSeasonsController,
  miruroCharactersController,
  miruroArtistsController,
  miruroArtController,
  miruroIdsController,
  miruroRecommendationsController,
  miruroEpisodeServersController,
  miruroEpisodeSourcesController,
  miruroProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', miruroHomeController);
router.get('/schedule', miruroScheduleController);
router.get('/browse/:category', miruroBrowseController);
router.get('/genre/:genre', miruroGenreController);
router.get('/search', miruroSearchController);
router.get('/search/suggestion', miruroSearchSuggestionController);
router.get('/anime/:animeId', miruroAnimeController);
router.get('/anime/:animeId/episodes', miruroEpisodesController);
router.get('/anime/:animeId/seasons', miruroSeasonsController);
router.get('/anime/:animeId/characters', miruroCharactersController);
router.get('/anime/:animeId/artists', miruroArtistsController);
router.get('/anime/:animeId/art', miruroArtController);
router.get('/anime/:animeId/ids', miruroIdsController);
router.get('/anime/:animeId/recommendations', miruroRecommendationsController);
router.get('/episode/servers', miruroEpisodeServersController);
router.get('/episode/sources', miruroEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return miruroProxyController(c);
});
router.get('/proxy/*', miruroProxyController);

export default router;
