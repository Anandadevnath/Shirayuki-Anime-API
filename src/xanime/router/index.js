import { Hono } from 'hono';
import {
  xanimeHomeController,
  xanimeBrowseController,
  xanimeScheduleController,
  xanimeGenreController,
  xanimeSearchController,
  xanimeSearchSuggestionController,
  xanimeAnimeController,
  xanimeEpisodesController,
  xanimeCharactersController,
  xanimeArtController,
  xanimeIdsController,
} from '../controllers/index.js';

const router = new Hono();
router.get('/', xanimeHomeController);
router.get('/schedule', xanimeScheduleController);
router.get('/browse/:category', xanimeBrowseController);
router.get('/genre/:genre', xanimeGenreController);
router.get('/search', xanimeSearchController);
router.get('/search/suggestion', xanimeSearchSuggestionController);
router.get('/anime/:animeId', xanimeAnimeController);
router.get('/anime/:animeId/episodes', xanimeEpisodesController);
router.get('/anime/:animeId/characters', xanimeCharactersController);
router.get('/anime/:animeId/art', xanimeArtController);
router.get('/anime/:animeId/ids', xanimeIdsController);

export default router;
