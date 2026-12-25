import { Hono } from 'hono';
import {
  animexHomeController,
  animexSearchController,
  animexSearchSuggestionController,
  animexAnimeController,
  animexEpisodesController,
  animexScheduleController,
  animexBrowseController,
  animexGenreController,
  animexSeasonsController,
  animexCharactersController,
  animexArtController,
  animexIdsController,
  animexRecommendationsController,
} from '../controllers/listings.js';
import { animexEpisodeServersController } from '../controllers/episode-servers.js';
import { animexEpisodeSourcesController } from '../controllers/episode-sources.js';
import { animexProxyController } from '../controllers/proxy.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', animexHomeController);
router.get('/schedule', animexScheduleController);
router.get('/browse/:category', animexBrowseController);
router.get('/genre/:genre', animexGenreController);
router.get('/search', animexSearchController);
router.get('/search/suggestion', animexSearchSuggestionController);
router.get('/anime/:animeId', animexAnimeController);
router.get('/anime/:animeId/episodes', animexEpisodesController);
router.get('/anime/:animeId/seasons', animexSeasonsController);
router.get('/anime/:animeId/characters', animexCharactersController);
router.get('/anime/:animeId/art', animexArtController);
router.get('/anime/:animeId/ids', animexIdsController);
router.get('/anime/:animeId/recommendations', animexRecommendationsController);
router.get('/episode/servers', animexEpisodeServersController);
router.get('/episode/sources', animexEpisodeSourcesController);
addProxyRoutes(router, animexProxyController);

export default router;
