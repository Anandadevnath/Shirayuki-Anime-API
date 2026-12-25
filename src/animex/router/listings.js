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
  animexArtistsController,
  animexArtController,
} from '../controllers/listings.js';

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
router.get('/anime/:animeId/artists', animexArtistsController);
router.get('/anime/:animeId/art', animexArtController);
export default router;
