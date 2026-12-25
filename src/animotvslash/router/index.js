import { Hono } from 'hono';
import {
  animotvslashHomeController,
  animotvslashBrowseController,
  animotvslashGenreController,
  animotvslashSearchController,
  animotvslashSearchSuggestionController,
  animotvslashAnimeController,
  animotvslashEpisodesController,
  animotvslashCharactersController,
  animotvslashArtController,
  animotvslashIdsController,
  animotvslashRecommendationsController,
  animotvslashEpisodeServersController,
  animotvslashEpisodeSourcesController,
  animotvslashProxyController,
} from '../controllers/index.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', animotvslashHomeController);
router.get('/browse/:category', animotvslashBrowseController);
router.get('/genre/:genre', animotvslashGenreController);
router.get('/search', animotvslashSearchController);
router.get('/search/suggestion', animotvslashSearchSuggestionController);
router.get('/anime/:animeId', animotvslashAnimeController);
router.get('/anime/:animeId/episodes', animotvslashEpisodesController);
router.get('/anime/:animeId/characters', animotvslashCharactersController);
router.get('/anime/:animeId/art', animotvslashArtController);
router.get('/anime/:animeId/ids', animotvslashIdsController);
router.get('/anime/:animeId/recommendations', animotvslashRecommendationsController);
router.get('/episode/servers', animotvslashEpisodeServersController);
router.get('/episode/sources', animotvslashEpisodeSourcesController);

addProxyRoutes(router, animotvslashProxyController);

export default router;
