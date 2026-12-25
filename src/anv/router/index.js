import { Hono } from 'hono';
import {
  anvHomeController,
  anvBrowseController,
  anvScheduleController,
  anvGenreController,
  anvSearchController,
  anvSearchSuggestionController,
  anvAnimeController,
  anvEpisodesController,
  anvSeasonsController,
  anvCharactersController,
  anvArtistsController,
  anvArtController,
  anvIdsController,
  anvRecommendationsController,
  anvEpisodeServersController,
  anvEpisodeSourcesController,
  anvProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', anvHomeController);
router.get('/schedule', anvScheduleController);
router.get('/browse/:category', anvBrowseController);
router.get('/genre/:genre', anvGenreController);
router.get('/search', anvSearchController);
router.get('/search/suggestion', anvSearchSuggestionController);
router.get('/anime/:animeId', anvAnimeController);
router.get('/anime/:animeId/episodes', anvEpisodesController);
router.get('/anime/:animeId/seasons', anvSeasonsController);
router.get('/anime/:animeId/characters', anvCharactersController);
router.get('/anime/:animeId/artists', anvArtistsController);
router.get('/anime/:animeId/art', anvArtController);
router.get('/anime/:animeId/ids', anvIdsController);
router.get('/anime/:animeId/recommendations', anvRecommendationsController);
router.get('/episode/servers', anvEpisodeServersController);
router.get('/episode/sources', anvEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return anvProxyController(c);
});
router.get('/proxy/*', anvProxyController);

export default router;
