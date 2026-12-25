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
  anikageArtController,
  anikageIdsController,
  anikageRecommendationsController,
  anikageEpisodeServersController,
  anikageEpisodeSourcesController,
  anikageProxyController,
} from '../controllers/index.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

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
router.get('/anime/:animeId/art', anikageArtController);
router.get('/anime/:animeId/ids', anikageIdsController);
router.get('/anime/:animeId/recommendations', anikageRecommendationsController);
router.get('/episode/servers', anikageEpisodeServersController);
router.get('/episode/sources', anikageEpisodeSourcesController);

addProxyRoutes(router, anikageProxyController);

export default router;
