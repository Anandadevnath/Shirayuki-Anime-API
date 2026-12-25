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
  anvArtController,
  anvIdsController,
  anvRecommendationsController,
  anvEpisodeServersController,
  anvEpisodeSourcesController,
  anvProxyController,
} from '../controllers/index.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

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
router.get('/anime/:animeId/art', anvArtController);
router.get('/anime/:animeId/ids', anvIdsController);
router.get('/anime/:animeId/recommendations', anvRecommendationsController);
router.get('/episode/servers', anvEpisodeServersController);
router.get('/episode/sources', anvEpisodeSourcesController);

addProxyRoutes(router, anvProxyController);

export default router;
