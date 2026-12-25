import { Hono } from 'hono';
import {
  anipmHomeController,
  anipmBrowseController,
  anipmScheduleController,
  anipmGenreController,
  anipmSearchController,
  anipmSearchSuggestionController,
  anipmAnimeController,
  anipmEpisodesController,
  anipmSeasonsController,
  anipmCharactersController,
  anipmArtController,
  anipmIdsController,
} from '../controllers/index.js';

const router = new Hono();
router.get('/', anipmHomeController);
router.get('/schedule', anipmScheduleController);
router.get('/browse/:category', anipmBrowseController);
router.get('/genre/:genre', anipmGenreController);
router.get('/search', anipmSearchController);
router.get('/search/suggestion', anipmSearchSuggestionController);
router.get('/anime/:animeId', anipmAnimeController);
router.get('/anime/:animeId/episodes', anipmEpisodesController);
router.get('/anime/:animeId/seasons', anipmSeasonsController);
router.get('/anime/:animeId/characters', anipmCharactersController);
router.get('/anime/:animeId/art', anipmArtController);
router.get('/anime/:animeId/ids', anipmIdsController);

export default router;
