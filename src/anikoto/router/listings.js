import { Hono } from 'hono';
import {
  anikotoHomeController,
  anikotoBrowseController,
  anikotoSearchController,
  anikotoSearchSuggestionController,
  anikotoAnimeController,
  anikotoEpisodesController,
  anikotoScheduleController,
  anikotoGenreController,
  anikotoSeasonsController,
  anikotoCharactersController,
  anikotoArtistsController,
  anikotoArtController,
  anikotoIdsController,
  anikotoRecommendationsController,
} from '../controllers/listings.js';

const router = new Hono();
router.get('/', anikotoHomeController);
router.get('/schedule', anikotoScheduleController);
router.get('/browse/:category', anikotoBrowseController);
router.get('/genre/:genre', anikotoGenreController);
router.get('/search', anikotoSearchController);
router.get('/search/suggestion', anikotoSearchSuggestionController);
router.get('/anime/:animeId', anikotoAnimeController);
router.get('/anime/:animeId/episodes', anikotoEpisodesController);
router.get('/anime/:animeId/seasons', anikotoSeasonsController);
router.get('/anime/:animeId/characters', anikotoCharactersController);
router.get('/anime/:animeId/artists', anikotoArtistsController);
router.get('/anime/:animeId/art', anikotoArtController);
router.get('/anime/:animeId/ids', anikotoIdsController);
router.get('/anime/:animeId/recommendations', anikotoRecommendationsController);
export default router;