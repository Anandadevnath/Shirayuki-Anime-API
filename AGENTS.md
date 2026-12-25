# AGENTS.md

Hono (ESM, `"type": "module"`) anime scraping REST API. Node 22+ (the Docker image runs 22). No build step — the server runs the source directly.

## Commands

- `npm run dev` — nodemon, restart on change
- `npm start` — single run
- Env: `PORT` (default **4000**), `NODE_ENV`, validated by `envalid` in `src/config/env.js` (invalid `NODE_ENV` throws at boot)
- No test suite, linter, formatter, or typecheck exist.

## Architecture

`index.js` is the only entrypoint: it creates the Hono app and mounts all routers under `/api/v2/<provider>/...`. There is **no auto-loader** — every new router must be imported and `app.route()`-registered in `index.js`.

Each provider under `src/<provider>/` follows the same shape:

- `_shared.js` — base URLs, headers, normalizers (at the provider root; hianime keeps its own in `scraper/_shared.js`)
- `scraper/` — pure fetch/parse functions (axios + cheerio), return plain data
- `controllers/` — wrap scrapers with `_cache.js`; hold validation and response envelope
- `router/` — Hono routers mapping paths to controllers

Providers: `anikoto`, `hianime`, `animex` (GraphQL + SvelteKit `__data.json` decode), `reanime` (public JSON API at reanime.cz), `anv`, plus `scrapling` (Python bridge).

`reanime` differs from the others: its listings/details/search are a pure JSON API (`reanime.cz/api/v1/*`, no cheerio), but its **streams are resolved server-side and proxied like hianime**. The flix resolver (`/api/flix/{anilistId}/{ep}?mal=...`) returns flixcloud embed links (`flixcloud.cc/e/<id>?v=N`); `src/reanime/scraper/flixcloud.js` replays the player's own crypto to turn one into a real, server-fetchable `.m3u8`: derive field names by SHA-256 hashing the page `obfuscation_seed`, pull the frag/iv/token/key-fragment, fetch `/api/m3u8/<token>`, mix the three fragments with the page's `w_payload` WASM module, then PBKDF2 → XOR-with-seed → SHA-256 → AES-256-CBC to decrypt the URL blob. The resulting m3u8 JWT is IP-bound, but since we fetch it from our own server it works. Playlist bodies are base64 + XOR-obfuscated with a second WASM key (`_c()`, exposed in-page as `window.__pk`); `src/reanime/scraper/proxy.js` decrypts them and rewrites children, with the XOR key threaded through `embeddedUrl` as a `key` query param. Media segments come in two forms: HD-1 is standard `#EXT-X-KEY` AES-128 (passed through; hls.js decrypts with the proxied `key.bin`), while servers like HD-2 wrap plaintext TS in a fake WebP/PNG container — the proxy replays the patched hls.js unwrap (strip the 12/8-byte image header, then XOR with a fixed 16-byte key unless the payload already starts with a `0x47` TS sync byte) and serves everything as `video/mp2t` so MSE accepts it. `/episode/sources` returns a **hianime-shaped** response (`tracks`/`intro`/`outro`/`sources[]`, but no `link`) with `sources[].url` a real m3u8 and `sources[].proxyM3u8` pointing at the `/api/v2/reanime/play` page (as hianime does; it re-resolves a fresh token on each open) and `sources[].embeddedUrl` the raw `/api/v2/reanime/proxy` playlist. `/play` is the standard hls.js player (shared `createPlayPage`), not an embed frame. If every server fails to resolve, sources degrade to the browser-only embed (`browserOnly: true`). Several reanime listing endpoints are auth-locked upstream (401): `/genres`, `/browse`, `/catalog`, `/trending`, `/upcoming` all fail, so listings are built on `/search`, which honors `format`/`status`/`season`/`year`/`genre`/`min_score`, ignores `sort`/`type`/`max_score` and always lists the most popular titles first. `/schedule?week=1` is an offset (next week), not a week number, and a `limit` above 2000 on `/episodes` silently becomes 30.


`anv` (`src/anv/`, anv.to) has an open catalog: `POST anv.to/api/catalog` with `{operation, variables}` (`HomeAnime`, `SearchAnime`, `BrowseAnime`, `AnimeDetail {slug}`). Streams are gated: `POST /api/episode {anilistId: <anv numeric id>, episode, prefer}` and every `/stream/*` URL return 403 unless the request carries the httpOnly `shiro_watch` cookie, which only the site's JS gets (curl_cffi impersonation is not enough). `src/anv/_shared.js` gets that cookie once per process by running `scripts/scrapling_worker.py` with `stealth: true, wait_cookie: "shiro_watch"` (~4s), then uses plain axios. Stream tokens are **bound to the cookie that requested them**, so the process shares one cookie and replaces it only when `/api/episode` returns 403. `ANV_COOKIE` env overrides it for hosts without Python or a browser. The playlists are a standard master/variant pair with no encryption. Segments are real MPEG-TS disguised as `file.jpg`/`.html`/`.js` with `image/jpeg` content-type. The proxy reuses hianime's exported `rewritePlaylist`/`isTransportStream` and only allows `https://anv.to/stream/*`. `BrowseAnime` honors `sort`, `format`, `status`, `season`, `seasonYear` and `genres` (exact names from `CatalogFilters`), 50 per page at most; `AiringSchedule` takes `start`/`end` in seconds. anv uses anikoto's slugs as ids, so `/seasons` reuses anikoto's scraper. Without a valid `server`, sources picks the first server whose first segment loads (a server can return a good playlist but 503 on every segment). Intro/outro come from AniSkip by MAL id (`src/utils/aniskip.js`), so a bare numeric `animeId` gets none.

## Conventions

- Controllers return `{ success, data, extractionTimeSec }` (errors: `{ success: false, error }`). Keep this envelope — `src/ui/landing.js` and the player pages depend on it.
- `src/utils/slim.js` cleans `data` at the response boundary, in every `_cache.js` and in the hianime and anikoto episode servers/sources controllers. The animex and reanime servers/sources and the anv sources controllers return `data` without it. It drops `source`, `heading`, `hash`, `referer`, null values and `total`/`rating` of 0. Keep scraper-internal fields (episode `token`, server `linkId`) out of anikoto responses.
- hianime responses carry only fields that the frontend or the `/play` page reads, except `/episode/sources`, which keeps the full stream shape that the README documents. An anime `id` is always the slug-id (`one-piece-1`) that `/anime/:animeId` and `animeEpisodeId` take. `anime` in `/art` and `counted` in `/schedule` are not rendered anywhere, but the frontend's zod schemas reject a response without them.
- anikoto returns the same keys as hianime wherever upstream has the data, with the slug (`naruto-eybxz`) as `id`. It has no spotlight `quality` or `episodes`, its `relations` carry no `episodes` (upstream shows only a planned total), and its `topViewed` cards also carry `type`. Two extras must stay: `url` on `/search` results, because the frontend takes the anikoto id from it and ignores `id`, and the anime `title` on `/anime/:animeId/episodes`, because `/play` shows it. Keep upstream's planned episode count out of `/search` cards: the frontend compares it with hianime's aired count and then skips shows that are still airing.
- anikoto's `/schedule` has no series premiere dates (`premiereDate`/`weekday` on `airing` and `upcoming`, `counted.premieres`/`tbd`), because they would take a request per title. Its cast comes from AniList through the `data-mal` id in the episode list, so a title without episodes has none, and `total` is left out when the cast was not read to the end. `/seasons` takes order and season numbers from upstream's `/api/seasons/{id}` and the cards from its search; titles without that data fall back to hianime's title matching.
- animex, reanime and anv serve the same paths and shapes as hianime, built with `src/utils/anime-shape.js` (cards, week, seasons, labels), `src/utils/anilist.js` (cast, shared with anikoto) and `src/utils/rankings.js` (score-cut lists, shared with anikoto). Leave out what upstream lacks instead of filling it with something else: none of the three has `topViewed`. `rating` is the AniList-style average divided by 10; `malScore` is only set from a real MAL score.
- `/anime/:animeId/ids` fills in what a provider lacks from ani.zip (`src/utils/external-ids.js`, kept 24 hours). hianime shows no MAL id, so it is read from the first episode's `zokoanime` embed url; a title without episodes has none.
- `/anime/:animeId/recommendations` uses the provider's own list, except on hianime and anv, whose lists are random titles. hianime takes AniList's list and finds each title through its own search (up to 12 requests), leaving out what it does not find. anv takes anikoto's list, because the ids are the same.
- `/search` on these three keeps fields that the frontend matcher (`../Shirayuki/lib/providers/hybrid/match.ts`) reads: `episodes.total` on all three, `publicId` on animex, `aliases` on reanime. An animex `id` is the public id (`naruto-20`).
- animex's GraphQL allows 30 requests in a short window and then answers 429 for minutes, so ask for several lists in one aliased query (`queryCatalogs`). Its `limit` is at most 30.
- `/api/v2/anikoto/browse/:category` serves the same ranking names as hianime. Upstream cannot filter by score, so `src/anikoto/scraper/search.js` reads 10 to 20 sorted pages, cuts them by the score on each card and keeps the list for 6 hours. Upstream answers 429 after about 60 quick requests, which would also hit search and streams, so keep those reads few and one at a time.
- `/api/v2/hianime/browse/:category` also serves rankings that hianime.at has no page for (`RANKINGS` in `src/hianime/scraper/search.js`), built on upstream's `score` band filter. Do not build lists on upstream's `mal_score`, `avg_score`, `trending` or `most_followed` sorts: they put unscored or arbitrary titles first.
- Each provider has its own `controllers/_cache.js` with a `provider:`-prefixed key (each copy also applies `slim`). Caching is an **in-memory `Map`**, per-process: wiped on restart, not shared across instances. Metadata lives 5 minutes. Episode sources, and the separate servers caches in hianime, anikoto, animex and reanime, live 60 seconds because stream tokens expire. Copy the pattern rather than refactoring into a shared module unless asked.
- Each `scraper/proxy.js` rewrites every URL in a playlist to its own proxy route: variants as `proxy/stream.m3u8?url=`, segments as `proxy/stream.ts?url=`, `URI="..."` attributes such as keys as `proxy?url=`; player pages (`src/ui/`) consume proxied sources.
- Cheerio/axios are re-exported from `src/utils/scrapper-deps.js`; import from there, not directly.
- Add new providers as a full `_shared.js` / `scraper/` / `controllers/` / `router/` set and register in `index.js`.

## Scrapling (Python bridge)

- `/api/v2/scrapling/fetch` spawns `scripts/scrapling_worker.py` via `child_process`, reading the request as JSON on stdin and returning JSON on stdout.
- Interpreter resolution order (`src/scrapling/index.js`): `SCRAPLING_PYTHON` env → `.venv/bin/python` → `.venv/Scripts/python.exe` → `python3`.
- Vanilla fetch needs no browser; `js=1` needs Playwright and `stealth=1` needs Scrapling's anti-bot extras, both installed via `requirements.txt` (`scrapling[fetchers]`) plus `scrapling install` for browser binaries, which go to the Playwright cache (`~/.cache/ms-playwright` on Linux), not `.venv`.
- Setup: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/scrapling install`. Versions: Scrapling 0.4.15. `requirements.txt` declares only the top-level dep; the rest is transitive.
- `scripts/scrapling_worker.py` uses the 0.4.x API: `Fetcher.get`, `DynamicFetcher.fetch`, `StealthyFetcher.fetch`.

## Deploy

Live deploy: Render free, Docker runtime (`Dockerfile` + `render.yaml`, health check `GET /health`). `vercel.json` only sets the framework and `NODE_ENV`; it is not the live deploy. Verify actual deploy wiring before trusting it.

## Gotchas

- `src/anikoto/.../streaming-server.js` is imported as `anikotoEpisodeSourcesRouter` — filenames don't always match the logical role.
- README endpoint tables are the fastest API reference, but trust `index.js` route mounts over README when they disagree.
- Scrapers depend on live third-party sites (`anikototv.to`, `hianime.at`, `animex.one`) and their private JSON/GraphQL endpoints; failures are often upstream changes or anti-bot, not local bugs. `proxy: false` is set on axios calls to avoid env-proxy interference.
