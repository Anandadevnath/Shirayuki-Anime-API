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

`reanime` differs from the others: its listings/details/search are a pure JSON API (`reanime.cz/api/v1/*`, no cheerio), but its **streams are resolved server-side and proxied like hianime**. The flix resolver (`/api/flix/{anilistId}/{ep}?mal=...`) returns flixcloud embed links (`flixcloud.cc/e/<id>?v=N`); `src/reanime/scraper/flixcloud.js` replays the player's own crypto to turn one into a real, server-fetchable `.m3u8`: derive field names by SHA-256 hashing the page `obfuscation_seed`, pull the frag/iv/token/key-fragment, fetch `/api/m3u8/<token>`, mix the three fragments with the page's `w_payload` WASM module, then PBKDF2 → XOR-with-seed → SHA-256 → AES-256-CBC to decrypt the URL blob. The resulting m3u8 JWT is IP-bound, but since we fetch it from our own server it works. Playlist bodies are base64 + XOR-obfuscated with a second WASM key (`_c()`, exposed in-page as `window.__pk`); `src/reanime/scraper/proxy.js` decrypts them and rewrites children, with the XOR key threaded through `embeddedUrl` as a `key` query param. Media segments come in two forms: HD-1 is standard `#EXT-X-KEY` AES-128 (passed through; hls.js decrypts with the proxied `key.bin`), while servers like HD-2 wrap plaintext TS in a fake WebP/PNG container — the proxy replays the patched hls.js unwrap (strip the 12/8-byte image header, then XOR with a fixed 16-byte key unless the payload already starts with a `0x47` TS sync byte) and serves everything as `video/mp2t` so MSE accepts it. `/episode/sources` returns a **hianime-shaped** response (`tracks`/`intro`/`outro`/`sources[]`, but no `link`) with `sources[].url` a real m3u8 and `sources[].proxyM3u8` pointing at the `/api/v2/reanime/play` page (as hianime does; it re-resolves a fresh token on each open) and `sources[].embeddedUrl` the raw `/api/v2/reanime/proxy` playlist. `/play` is the standard hls.js player (shared `createPlayPage`), not an embed frame. If every server fails to resolve, sources degrade to the browser-only embed (`browserOnly: true`). Several reanime listing endpoints are auth-locked upstream (401): `/genres`, `/browse`, `/catalog`, `/trending`, `/upcoming` all fail, so genre/catalog are built on `/search` filters (`format`/`status`/`season`/`year` honored; `sort`/`type` ignored; bare `genre` only filters with a real keyword).


`anv` (`src/anv/`, anv.to) has an open catalog: `POST anv.to/api/catalog` with `{operation, variables}` (`HomeAnime`, `SearchAnime`, `BrowseAnime`, `AnimeDetail {slug}`). Streams are gated: `POST /api/episode {anilistId: <anv numeric id>, episode, prefer}` and every `/stream/*` URL return 403 unless the request carries the httpOnly `shiro_watch` cookie, which only the site's JS gets (curl_cffi impersonation is not enough). `src/anv/_shared.js` gets that cookie once per process by running `scripts/scrapling_worker.py` with `stealth: true, wait_cookie: "shiro_watch"` (~4s), then uses plain axios. Stream tokens are **bound to the cookie that requested them**, so the process shares one cookie and replaces it only when `/api/episode` returns 403. `ANV_COOKIE` env overrides it for hosts without Python or a browser. The playlists are a standard master/variant pair with no encryption. Segments are real MPEG-TS disguised as `file.jpg`/`.html`/`.js` with `image/jpeg` content-type. The proxy reuses hianime's exported `rewritePlaylist`/`isTransportStream` and only allows `https://anv.to/stream/*`. Routes: `/api/v2/anv`, `/search?q=`, `/browse`, `/anime/:slug`, `/anime/:slug/episodes`, `/episode/sources?animeId=<slug|id>&ep=&category=&server=`, `/proxy`, `/play`. Without a valid `server`, sources picks the first server whose first segment loads (a server can return a good playlist but 503 on every segment). Intro/outro come from AniSkip by MAL id (`src/utils/aniskip.js`), so a bare numeric `animeId` gets none.

## Conventions

- Controllers return `{ success, data, extractionTimeSec }` (errors: `{ success: false, error }`). Keep this envelope — `src/ui/landing.js` and the player pages depend on it.
- hianime and anikoto pass `data` through `src/utils/slim.js` at the response boundary: it drops `source`, `heading`, `hash`, `referer`, null values and `total`/`rating` of 0. Keep scraper-internal fields (episode `token`, server `linkId`) out of anikoto responses.
- hianime responses carry only fields that the frontend or the `/play` page reads, except `/episode/sources`, which keeps the full stream shape that the README documents. An anime `id` is always the slug-id (`one-piece-1`) that `/anime/:animeId` and `animeEpisodeId` take. `anime` in `/art` and `counted` in `/schedule` are not rendered anywhere, but the frontend's zod schemas reject a response without them.
- anikoto returns the same keys as hianime wherever upstream has the data, with the slug (`naruto-eybxz`) as `id`. It has no `relations` and no spotlight `quality` or `episodes`, and its `topViewed` cards also carry `type`. Two extras must stay: `url` on `/search` results, because the frontend takes the anikoto id from it and ignores `id`, and the anime `title` on `/anime/:animeId/episodes`, because `/play` shows it. Keep upstream's planned episode count out of `/search` cards: the frontend compares it with hianime's aired count and then skips shows that are still airing.
- `/api/v2/anikoto/browse/:category` serves the same ranking names as hianime. Upstream cannot filter by score, so `src/anikoto/scraper/search.js` reads 10 to 20 sorted pages, cuts them by the score on each card and keeps the list for 6 hours. Upstream answers 429 after about 60 quick requests, which would also hit search and streams, so keep those reads few and one at a time.
- `/api/v2/hianime/browse/:category` also serves rankings that hianime.at has no page for (`RANKINGS` in `src/hianime/scraper/search.js`), built on upstream's `score` band filter. Do not build lists on upstream's `mal_score`, `avg_score`, `trending` or `most_followed` sorts: they put unscored or arbitrary titles first.
- Each provider has its own `controllers/_cache.js` with a `provider:`-prefixed key (the hianime and anikoto copies also apply `slim`). Caching is an **in-memory `Map`**, per-process: wiped on restart, not shared across instances. Metadata lives 5 minutes. Episode sources, and the separate servers caches in hianime, anikoto, animex and reanime, live 60 seconds because stream tokens expire. Copy the pattern rather than refactoring into a shared module unless asked.
- Proxy routers rewrite `master.m3u8` → `proxy/stream.m3u8`; player pages (`src/ui/`) consume proxied sources.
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
