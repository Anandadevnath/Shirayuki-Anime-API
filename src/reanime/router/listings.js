import { Hono } from 'hono';
import {
  reanimeHomeController,
  reanimeScheduleController,
  reanimeBrowseController,
  reanimeGenreController,
  reanimeSearchController,
  reanimeSearchSuggestionController,
  reanimeAnimeController,
  reanimeEpisodesController,
  reanimeCharactersController,
  reanimeArtistsController,
  reanimeArtController,
  reanimeIdsController,
  reanimeRecommendationsController,
  reanimeSeasonsController,
} from '../controllers/listings.js';

const router = new Hono();
router.get('/', reanimeHomeController);
router.get('/schedule', reanimeScheduleController);
router.get('/browse/:category', reanimeBrowseController);
router.get('/genre/:genre', reanimeGenreController);
router.get('/search', reanimeSearchController);
router.get('/search/suggestion', reanimeSearchSuggestionController);
router.get('/anime/:animeId', reanimeAnimeController);
router.get('/anime/:animeId/episodes', reanimeEpisodesController);
router.get('/anime/:animeId/seasons', reanimeSeasonsController);
router.get('/anime/:animeId/characters', reanimeCharactersController);
router.get('/anime/:animeId/artists', reanimeArtistsController);
router.get('/anime/:animeId/art', reanimeArtController);
router.get('/anime/:animeId/ids', reanimeIdsController);
router.get('/anime/:animeId/recommendations', reanimeRecommendationsController);
export default router;
