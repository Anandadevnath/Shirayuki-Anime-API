import { Hono } from 'hono';
import {
  animefrenzyHomeController,
  animefrenzySearchController,
  animefrenzySearchSuggestionController,
  animefrenzyAnimeController,
  animefrenzyEpisodesController,
  animefrenzySeasonsController,
  animefrenzyCharactersController,
  animefrenzyArtController,
  animefrenzyIdsController,
  animefrenzyEpisodeServersController,
  animefrenzyEpisodeSourcesController,
  animefrenzyProxyController,
} from '../controllers/index.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', animefrenzyHomeController);
router.get('/search', animefrenzySearchController);
router.get('/search/suggestion', animefrenzySearchSuggestionController);
router.get('/anime/:animeId', animefrenzyAnimeController);
router.get('/anime/:animeId/episodes', animefrenzyEpisodesController);
router.get('/anime/:animeId/seasons', animefrenzySeasonsController);
router.get('/anime/:animeId/characters', animefrenzyCharactersController);
router.get('/anime/:animeId/art', animefrenzyArtController);
router.get('/anime/:animeId/ids', animefrenzyIdsController);
router.get('/episode/servers', animefrenzyEpisodeServersController);
router.get('/episode/sources', animefrenzyEpisodeSourcesController);

addProxyRoutes(router, animefrenzyProxyController);

export default router;
