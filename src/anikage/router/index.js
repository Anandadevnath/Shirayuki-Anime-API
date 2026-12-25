import { Hono } from 'hono';
import {
  anikageHomeController,
  anikageBrowseController,
  anikageScheduleController,
  anikageGenreController,
  anikageSearchController,
  anikageSearchSuggestionController,
  anikageAnimeController,
  anikageEpisodesController,
  anikageSeasonsController,
  anikageCharactersController,
  anikageArtistsController,
  anikageArtController,
  anikageIdsController,
  anikageRecommendationsController,
  anikageEpisodeServersController,
  anikageEpisodeSourcesController,
  anikageProxyController,
} from '../controllers/index.js';
import { PLAYER_PAGE_HTML } from '../../ui/generic-player.js';
import { getPublicUrl } from '../../utils/request-origin.js';

const router = new Hono();
router.get('/', anikageHomeController);
router.get('/schedule', anikageScheduleController);
router.get('/browse/:category', anikageBrowseController);
router.get('/genre/:genre', anikageGenreController);
router.get('/search', anikageSearchController);
router.get('/search/suggestion', anikageSearchSuggestionController);
router.get('/anime/:animeId', anikageAnimeController);
router.get('/anime/:animeId/episodes', anikageEpisodesController);
router.get('/anime/:animeId/seasons', anikageSeasonsController);
router.get('/anime/:animeId/characters', anikageCharactersController);
router.get('/anime/:animeId/artists', anikageArtistsController);
router.get('/anime/:animeId/art', anikageArtController);
router.get('/anime/:animeId/ids', anikageIdsController);
router.get('/anime/:animeId/recommendations', anikageRecommendationsController);
router.get('/episode/servers', anikageEpisodeServersController);
router.get('/episode/sources', anikageEpisodeSourcesController);

// Browser tab opening a proxied playlist directly gets an hls.js page (same as hianime).
router.get('/proxy', (c) => {
  if ((c.req.header('accept') || '').includes('text/html')) {
    c.header('Cache-Control', 'no-store');
    return c.html(PLAYER_PAGE_HTML(getPublicUrl(c)));
  }
  return anikageProxyController(c);
});
router.get('/proxy/*', anikageProxyController);

export default router;
