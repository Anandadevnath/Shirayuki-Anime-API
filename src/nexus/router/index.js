import { Hono } from 'hono';
import {
  nexusHomeController,
  nexusBrowseController,
  nexusScheduleController,
  nexusGenreController,
  nexusSearchController,
  nexusSearchSuggestionController,
  nexusAnimeController,
  nexusEpisodesController,
  nexusSeasonsController,
  nexusCharactersController,
  nexusArtController,
  nexusIdsController,
  nexusEpisodeServersController,
  nexusEpisodeSourcesController,
  nexusProxyController,
} from '../controllers/index.js';

const router = new Hono();
router.get('/', nexusHomeController);
router.get('/schedule', nexusScheduleController);
router.get('/browse/:category', nexusBrowseController);
router.get('/genre/:genre', nexusGenreController);
router.get('/search', nexusSearchController);
router.get('/search/suggestion', nexusSearchSuggestionController);
router.get('/anime/:animeId', nexusAnimeController);
router.get('/anime/:animeId/episodes', nexusEpisodesController);
router.get('/anime/:animeId/seasons', nexusSeasonsController);
router.get('/anime/:animeId/characters', nexusCharactersController);
router.get('/anime/:animeId/art', nexusArtController);
router.get('/anime/:animeId/ids', nexusIdsController);
router.get('/episode/servers', nexusEpisodeServersController);
router.get('/episode/sources', nexusEpisodeSourcesController);
router.get('/proxy/*', nexusProxyController);

export default router;
