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
import { addProxyRoutes } from '../../utils/proxy-routes.js';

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

addProxyRoutes(router, anilightProxyController);

export default router;
