import { Hono } from 'hono';
import {
  anikotoHomeController,
  anikotoBrowseController,
  anikotoSearchController,
  anikotoSearchSuggestionController,
  anikotoAnimeController,
  anikotoEpisodesController,
  anikotoScheduleController,
  anikotoGenreController,
  anikotoSeasonsController,
  anikotoCharactersController,
  anikotoArtController,
  anikotoIdsController,
  anikotoRecommendationsController,
} from '../controllers/listings.js';
import { anikotoEpisodeServersController } from '../controllers/episode-servers.js';
import { anikotoEpisodeSourcesController } from '../controllers/episode-sources.js';
import { anikotoProxyController } from '../controllers/proxy.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', anikotoHomeController);
router.get('/schedule', anikotoScheduleController);
router.get('/browse/:category', anikotoBrowseController);
router.get('/genre/:genre', anikotoGenreController);
router.get('/search', anikotoSearchController);
router.get('/search/suggestion', anikotoSearchSuggestionController);
router.get('/anime/:animeId', anikotoAnimeController);
router.get('/anime/:animeId/episodes', anikotoEpisodesController);
router.get('/anime/:animeId/seasons', anikotoSeasonsController);
router.get('/anime/:animeId/characters', anikotoCharactersController);
router.get('/anime/:animeId/art', anikotoArtController);
router.get('/anime/:animeId/ids', anikotoIdsController);
router.get('/anime/:animeId/recommendations', anikotoRecommendationsController);
router.get('/episode/servers', anikotoEpisodeServersController);
router.get('/episode/sources', anikotoEpisodeSourcesController);
addProxyRoutes(router, anikotoProxyController);

export default router;
