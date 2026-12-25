import { Hono } from 'hono';
import {
  anilightHomeController,
  anilightBrowseController,
  anilightScheduleController,
  anilightGenreController,
  anilightSearchController,
  anilightSearchSuggestionController,
  anilightAnimeController,
  anilightEpisodesController,
  anilightSeasonsController,
  anilightCharactersController,
  anilightArtController,
  anilightIdsController,
  anilightRecommendationsController,
  anilightEpisodeServersController,
  anilightEpisodeSourcesController,
  anilightProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', anilightHomeController);
router.get('/schedule', anilightScheduleController);
router.get('/browse/:category', anilightBrowseController);
router.get('/genre/:genre', anilightGenreController);
router.get('/search', anilightSearchController);
router.get('/search/suggestion', anilightSearchSuggestionController);
router.get('/anime/:animeId', anilightAnimeController);
router.get('/anime/:animeId/episodes', anilightEpisodesController);
router.get('/anime/:animeId/seasons', anilightSeasonsController);
router.get('/anime/:animeId/characters', anilightCharactersController);
router.get('/anime/:animeId/art', anilightArtController);
router.get('/anime/:animeId/ids', anilightIdsController);
router.get('/anime/:animeId/recommendations', anilightRecommendationsController);
router.get('/episode/servers', anilightEpisodeServersController);
router.get('/episode/sources', anilightEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return anilightProxyController(c);
});
router.get('/proxy/*', anilightProxyController);

export default router;
