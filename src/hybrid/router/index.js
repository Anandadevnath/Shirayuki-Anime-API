import { Hono } from 'hono';
import { createHybridControllers } from '../controllers/index.js';

// There is no /proxy here: stream urls point at the proxy of the provider they come from.
export const createHybridRouter = (app) => {
  const hybrid = createHybridControllers(app);
  const router = new Hono();
  router.get('/', hybrid.home);
  router.get('/schedule', hybrid.schedule);
  router.get('/browse/:category', hybrid.browse);
  router.get('/genre/:genre', hybrid.genre);
  router.get('/search', hybrid.search);
  router.get('/search/suggestion', hybrid.suggestion);
  router.get('/anime/:animeId', hybrid.anime);
  router.get('/anime/:animeId/episodes', hybrid.episodes);
  router.get('/anime/:animeId/seasons', hybrid.seasons);
  router.get('/anime/:animeId/characters', hybrid.characters);
  router.get('/anime/:animeId/art', hybrid.art);
  router.get('/anime/:animeId/ids', hybrid.ids);
  router.get('/anime/:animeId/recommendations', hybrid.recommendations);
  router.get('/episode/servers', hybrid.servers);
  router.get('/episode/sources', hybrid.sources);
  router.get('/subtitles.vtt', hybrid.subtitles);
  return router;
};
