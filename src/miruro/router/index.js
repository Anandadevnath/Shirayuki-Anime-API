import { Hono } from 'hono';
import {
  miruroHomeController,
  miruroBrowseController,
  miruroScheduleController,
  miruroGenreController,
  miruroSearchController,
  miruroSearchSuggestionController,
  miruroAnimeController,
  miruroEpisodesController,
  miruroSeasonsController,
  miruroCharactersController,
  miruroArtController,
  miruroIdsController,
  miruroRecommendationsController,
  miruroEpisodeServersController,
  miruroEpisodeSourcesController,
  miruroProxyController,
} from '../controllers/index.js';
import { addProxyRoutes } from '../../utils/proxy-routes.js';

const router = new Hono();
router.get('/', miruroHomeController);
router.get('/schedule', miruroScheduleController);
router.get('/browse/:category', miruroBrowseController);
router.get('/genre/:genre', miruroGenreController);
router.get('/search', miruroSearchController);
router.get('/search/suggestion', miruroSearchSuggestionController);
router.get('/anime/:animeId', miruroAnimeController);
router.get('/anime/:animeId/episodes', miruroEpisodesController);
router.get('/anime/:animeId/seasons', miruroSeasonsController);
router.get('/anime/:animeId/characters', miruroCharactersController);
router.get('/anime/:animeId/art', miruroArtController);
router.get('/anime/:animeId/ids', miruroIdsController);
router.get('/anime/:animeId/recommendations', miruroRecommendationsController);
router.get('/episode/servers', miruroEpisodeServersController);
router.get('/episode/sources', miruroEpisodeSourcesController);

addProxyRoutes(router, miruroProxyController);

export default router;
