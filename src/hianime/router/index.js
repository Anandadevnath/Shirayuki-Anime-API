import { Hono } from 'hono';
import {
  hianimeHomeController,
  hianimeScheduleController,
  hianimeBrowseController,
  hianimeGenreController,
  hianimeSearchController,
  hianimeSearchSuggestionController,
  hianimeAnimeController,
  hianimeEpisodesController,
  hianimeSeasonsController,
  hianimeCharactersController,
  hianimeArtController,
  hianimeIdsController,
  hianimeRecommendationsController,
} from '../controllers/listings.js';
import { hianimeEpisodeServersController } from '../controllers/episode-servers.js';
import { hianimeEpisodeSourcesController } from '../controllers/episode-sources.js';
import { hianimeProxyController } from '../controllers/proxy.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', hianimeHomeController);
router.get('/schedule', hianimeScheduleController);
router.get('/browse/:category', hianimeBrowseController);
router.get('/genre/:genre', hianimeGenreController);
router.get('/search', hianimeSearchController);
router.get('/search/suggestion', hianimeSearchSuggestionController);
router.get('/anime/:animeId', hianimeAnimeController);
router.get('/anime/:animeId/episodes', hianimeEpisodesController);
router.get('/anime/:animeId/seasons', hianimeSeasonsController);
router.get('/anime/:animeId/characters', hianimeCharactersController);
router.get('/anime/:animeId/art', hianimeArtController);
router.get('/anime/:animeId/ids', hianimeIdsController);
router.get('/anime/:animeId/recommendations', hianimeRecommendationsController);
router.get('/episode/servers', hianimeEpisodeServersController);
router.get('/episode/sources', hianimeEpisodeSourcesController);
addProxyRoutes(router, hianimeProxyController);

export default router;
