# API reference

Every endpoint of every provider. For setup and an overview, see the [README](../README.md).

**Contents:** [Conventions](#conventions) · [Hybrid](#hybrid) · [HiAnime](#hianime) · [Anikoto](#anikoto) · [Animex](#animex) · [Re:ANIME](#reanime) · [anv](#anv) · [anikage](#anikage) · [miruro](#miruro) · [anilight](#anilight) · [animotvslash](#animotvslash) · [animefrenzy](#animefrenzy) · [anipm](#anipm) · [nexus](#nexus) · [xanime](#xanime) · [Scrapling bridge](#scrapling-bridge) · [Stream response](#stream-response) · [Error handling](#error-handling)

Base URL: `http://localhost:4000/api/v2`

## Conventions

- All routes are `GET`. CORS is enabled globally.
- Success envelope: `{"success": true, "data": ..., "extractionTimeSec": 0.42}`
- Error envelope: `{"success": false, "error": "..."}`. Unmatched routes return
  `{"success": false, "message": "Endpoint not found"}` with `404`.
- Metadata responses are cached in memory for 5 minutes per route + parameter set;
  resolved stream sources for 60 seconds (provider tokens expire quickly). The cache
  is per process and cleared on restart.

## Hybrid

One provider made of all the others, so a client needs to follow only this one. Responses have the HiAnime shape plus `provider`, the provider that answered. When a site is down, blocked or lacks the title, the next one is used.

| Endpoint | Description |
| --- | --- |
| `/hybrid` | Home, with missing blocks filled from other providers. Trending, airing, upcoming and most viewed hold what at least three providers share, latest episodes what two share |
| `/hybrid/schedule` | Release calendar for the next 7 days (UTC), merged from every provider |
| `/hybrid/browse/:category?page=1` | Categories (`az-list`, `tv`, `movie`, `top-airing`, `top-upcoming`, `recently-updated`, …), from the catalog or the first provider that has them |
| `/hybrid/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (popular but 5.5–6.5), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5), `classics` (TV, 7.5+, from 2005 or earlier), `most-popular`, `most-favorite`, `most-watched` |
| `/hybrid/genre/:genre?page=1` | Titles by genre |
| `/hybrid/search?q=naruto&page=1` | Search |
| `/hybrid/search/suggestion?q=naruto` | Autocomplete |
| `/hybrid/anime/:animeId` | Details, with missing fields filled from other providers |
| `/hybrid/anime/:animeId/episodes` | Episode list |
| `/hybrid/anime/:animeId/seasons` | Franchise seasons |
| `/hybrid/anime/:animeId/characters?limit=24` | Characters with voice actors |
| `/hybrid/anime/:animeId/art?charLimit=24` | Studios, producers, characters |
| `/hybrid/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids |
| `/hybrid/anime/:animeId/recommendations` | Similar anime |
| `/hybrid/episode/servers?episodeId=` | `auto`, then every server of every provider that has the episode |
| `/hybrid/episode/sources?episodeId=&category=sub\|dub&server=` | Stream, checked down to its first segment |
| `/hybrid/play?animeEpisodeId=one-piece-1&ep=1` | Test player |

- `animeId` is a HiAnime id (`one-piece-1`), an AniList id (`21`) or `provider~id` (`animex~one-piece-21`). Pass back the id that a list gave you.
- `/browse/az-list` (and `az-list%2FA` to `Z`, `az-list%2Fother`) has every anime of all providers once. It is a snapshot; refresh it with `node scripts/build-hybrid-catalog.js` while the server runs. Names and ids are matched with [anime-offline-database](https://github.com/manami-project/anime-offline-database) (ODbL).
- The other lists are picked out of A–Z: `most-popular` (20,000+ AniList users), `most-favorite` (1,000+ favourites), `most-watched` and `most-viewed` (20,000+ users watching or finished), and `tv`, `movie`, `ova`, `ona`, `special`, `music` by type.
- `episodeId` comes from `/episodes` (`one-piece-1~5`). `animeId` with `ep` also works.
- Without `server`, or with `server=auto`, sources compares the streams that load and returns the best one, by `quality`, subtitles and skip times. With a server it returns that one; when it is dead or slow, the best other one with `switched: true`.
- `sources[0].embeddedUrl` always plays as it is. `link` plays too, with the `referer` field when there is one.

## HiAnime

| Endpoint | Description |
|----------|-------------|
| `/hianime` | Home — spotlight, trending, top-viewed charts, latest sections |
| `/hianime/schedule` | Weekly release calendar |
| `/hianime/browse/:category?page=1` | Curated pages (`az-list`, `most-popular`, `tv`, `movie`, …) |
| `/hianime/browse/:ranking?page=1` | Rankings: `top-rated` (score 8.5+), `overrated` (popular but 5.5–6.5), `underrated` (7.5–8.5, best-known titles left out), `worst-rated` (4.5–5.5), `classics` (7.5–8.5, from 2005 or earlier), `most-watched` |
| `/hianime/genre/:genre?page=1` | Titles by genre |
| `/hianime/search?q=&page=1` | Keyword search |
| `/hianime/search/suggestion?q=` | Autocomplete suggestions |
| `/hianime/anime/:animeId` | Full metadata (synopsis, score, genres, rating) |
| `/hianime/anime/:animeId/episodes` | Episode list with episode ids, plus titles where upstream has them |
| `/hianime/anime/:animeId/seasons` | Franchise seasons |
| `/hianime/anime/:animeId/characters?limit=` | Characters |
| `/hianime/anime/:animeId/art` | Studios/producers, characters with voice actors, lead company |
| `/hianime/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/hianime/anime/:animeId/recommendations` | Similar anime |
| `/hianime/episode/servers?animeEpisodeId=&ep=1` | Sub/dub servers for an episode (`HD-1`, `HD-2`, …) |
| `/hianime/episode/sources?animeEpisodeId=&ep=1&server=HD-1&category=sub` | m3u8 + subtitle tracks + intro/outro. `server` optional — resolvers are tried in order |
| `/hianime/proxy?url=&ref=` | HLS playlist proxy (rewrites master → `stream.m3u8`) |
| `/hianime/play?animeEpisodeId=&ep=1&server=&category=` | Built-in hls.js player page |

The `id` of every anime is its slug-id (`one-piece-1`), ready to pass as `:animeId` or `animeEpisodeId`.

## Anikoto

| Endpoint | Description |
|----------|-------------|
| `/anikoto` | Home — spotlight, latest episodes, upcoming, day/week/month rankings |
| `/anikoto/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/anikoto/browse/:category?page=1` | Upstream listing pages (`az-list`, `most-viewed`, `latest-updated`, `type%2Fmovie`, …) |
| `/anikoto/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+) and `overrated` (5.5–6.5), both among the 600 most viewed titles; `underrated` (TV, 7.5–8.5, ranked 1,201 to 1,500 by views), `worst-rated` (TV under 5.5, lowest first), `classics` (TV from 2005 or earlier, highest score first), `most-watched` |
| `/anikoto/genre/:genre?page=1` | Titles by genre |
| `/anikoto/search?q=&page=1` | Keyword search |
| `/anikoto/search/suggestion?q=` | Suggestions |
| `/anikoto/anime/:animeId` | Full metadata (synopsis, score, genres, sub/dub counts, related titles) |
| `/anikoto/anime/:animeId/episodes` | Episode list with episode ids, plus titles where upstream has them |
| `/anikoto/anime/:animeId/seasons` | Franchise seasons |
| `/anikoto/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/anikoto/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/anikoto/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/anikoto/anime/:animeId/recommendations` | Similar anime |
| `/anikoto/episode/servers?animeId=&ep=1` | Servers (`HD-1`, `Vidstream-1`, `Vidstream-2`) |
| `/anikoto/episode/sources?animeId=&ep=1&server=Vidstream-1&category=sub` | m3u8 + subtitles |
| `/anikoto/proxy?url=&ref=` | HLS playlist proxy |
| `/anikoto/play?animeId=&ep=1` | Built-in player page |

The `id` of every anime is its slug (`naruto-eybxz`), ready to pass as `:animeId` or `animeId`. The first request for `top-rated`, `overrated`, `underrated` or `worst-rated` takes a few seconds; the list is then kept for 6 hours.

## Animex

| Endpoint | Description |
|----------|-------------|
| `/animex` | Home — spotlight, trending, top airing, popular, latest episodes, upcoming |
| `/animex/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/animex/browse/:category?page=1` | `az-list`, `most-popular`, `most-favorite`, `recently-added`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/animex/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (5.5–6.5, most popular first), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5), `classics` (TV from 2005 or earlier, 7.5+) |
| `/animex/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/animex/search?q=&page=1` | Keyword search (`q` optional — omit for full-catalog pagination) |
| `/animex/search/suggestion?q=` | Suggestions |
| `/animex/anime/:animeId` | Full metadata in hianime's shape |
| `/animex/anime/:animeId/episodes` | Episode list with episode ids, plus titles where upstream has them |
| `/animex/anime/:animeId/seasons` | Franchise series and movies |
| `/animex/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/animex/anime/:animeId/art?charLimit=24` | Studios, characters with voice actors, lead company |
| `/animex/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/animex/anime/:animeId/recommendations` | Similar anime |
| `/animex/episode/servers?animeId=&ep=1` | Providers (`Nero`, `Yuki`, `Zuna`, …) |
| `/animex/episode/sources?animeId=&ep=1&server=nero&category=sub` | m3u8 + subtitles + intro/outro chapters |
| `/animex/proxy?url=&ref=` | HLS playlist proxy |
| `/animex/play?animeId=&ep=1` | Built-in player page |

## Re:ANIME

| Endpoint | Description |
|----------|-------------|
| `/reanime` | Home — spotlight, trending, top airing, popular, latest episodes, upcoming |
| `/reanime/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/reanime/browse/:category?page=1` | `most-popular`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/reanime/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (5.5–6.5, among the 600 most popular titles), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5, among the 2,000 most popular), `classics` (TV from 2005 or earlier, 7.5+) |
| `/reanime/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/reanime/search?q=&format=&status=&season=&year=&genre=` | Keyword search with filters |
| `/reanime/search/suggestion?q=` | Suggestions |
| `/reanime/anime/:animeId` | Full metadata in hianime's shape |
| `/reanime/anime/:animeId/episodes` | Episode list with episode ids, plus titles where upstream has them |
| `/reanime/anime/:animeId/seasons` | Franchise series and movies |
| `/reanime/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/reanime/anime/:animeId/art?charLimit=24` | Studios and producers, characters with voice actors, lead company |
| `/reanime/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/reanime/anime/:animeId/recommendations` | Similar anime |
| `/reanime/episode/servers?animeId=&ep=1` | flixcloud servers (`HD-1`, `HD-2`) |
| `/reanime/episode/sources?animeId=&ep=1` | Server-resolved m3u8 (streams are decrypted server-side; response is hianime-shaped) |
| `/reanime/proxy?url=&key=` | HLS proxy (decrypts and rewrites playlists and segments) |
| `/reanime/play?animeId=&ep=1` | Built-in player page |

## anv

| Endpoint | Description |
|----------|-------------|
| `/anv` | Home — spotlight, trending, top airing, popular, latest episodes, upcoming |
| `/anv/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/anv/browse/:category?page=1` | `az-list`, `most-popular`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/anv/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+, among the 600 most popular titles), `overrated` (5.5–6.5, among the 600 most popular titles), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5, lowest first), `classics` (TV from 2005 or earlier, 7.5+) |
| `/anv/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/anv/search?q=&page=1` | Keyword search |
| `/anv/search/suggestion?q=` | Suggestions |
| `/anv/anime/:animeId` | Full metadata in hianime's shape |
| `/anv/anime/:animeId/episodes` | Episode list with episode ids, plus titles where upstream has them |
| `/anv/anime/:animeId/seasons` | Franchise series and movies |
| `/anv/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/anv/anime/:animeId/art?charLimit=24` | Studios, characters with voice actors, lead company |
| `/anv/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/anv/anime/:animeId/recommendations` | Similar anime |
| `/anv/episode/servers?animeId=&ep=1` | Sub/dub server lists (`Orange`, `Pear`, `Banana`) |
| `/anv/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + AniSkip intro/outro. The first call bootstraps a session cookie via the stealth browser (~4s) |
| `/anv/proxy?url=` | Cookie-carrying HLS proxy for `anv.to/stream/*` |
| `/anv/play?animeId=&ep=1` | Built-in player page |

## anikage

Anime ids are the site's own short codes (`kryiqaEgBJ`) and are case-sensitive.

| Endpoint | Description |
|----------|-------------|
| `/anikage` | Home — spotlight, trending, top airing, popular, most viewed (day and week), latest episodes, upcoming |
| `/anikage/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/anikage/browse/:category?page=1` | `az-list`, `most-popular`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special`. Includes adult titles, like the site |
| `/anikage/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (5.5–6.5, among the 600 most popular titles), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5, lowest first), `classics` (TV from 2005 or earlier, 7.5+) |
| `/anikage/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/anikage/search?q=&page=1` | Keyword search |
| `/anikage/search/suggestion?q=` | Suggestions |
| `/anikage/anime/:animeId` | Full metadata in hianime's shape |
| `/anikage/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/anikage/anime/:animeId/seasons` | Franchise series and movies in watch order |
| `/anikage/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/anikage/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/anikage/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/anikage/anime/:animeId/recommendations` | Similar anime |
| `/anikage/episode/servers?animeId=&ep=1` | Sub/dub server lists (`Koto`, `Rai`, `Kite`, `Ken`) |
| `/anikage/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro. Without `server` it takes the first one that plays |
| `/anikage/proxy?url=` | HLS proxy for anikage's media host (`audio=en` makes English the default track) |
| `/anikage/play?animeId=&ep=1` | Built-in player page |

## miruro

Anime ids are AniList ids (`154587`). The few titles without one use the site's own
32-character id. Lists have 15 titles per page and no `totalPages` (`underrated` has 30
and gives it), and one request can go at most 100 pages past the last page that was read (about 35 seconds).

| Endpoint | Description |
|----------|-------------|
| `/miruro` | Home — spotlight, trending, top airing, popular, latest episodes, upcoming |
| `/miruro/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/miruro/browse/:category?page=1` | `az-list`, `most-popular`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/miruro/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (5.5–6.4), `underrated` (TV, 7.5–8.4, best-known titles left out; the first call takes about 15 seconds), `worst-rated` (TV under 5.5, lowest first), `classics` (TV from 2005 or earlier, 7.5+) |
| `/miruro/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/miruro/search?q=&page=1` | Keyword search |
| `/miruro/search/suggestion?q=` | Suggestions |
| `/miruro/anime/:animeId` | Full metadata in hianime's shape |
| `/miruro/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/miruro/anime/:animeId/seasons` | Franchise series and movies in release order |
| `/miruro/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/miruro/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/miruro/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/miruro/anime/:animeId/recommendations` | Similar anime |
| `/miruro/episode/servers?animeId=&ep=1` | Sub/dub server lists (`Vid`, `Vidstream-1`, `icarus`, …; `Hardsub` servers have burned-in subtitles) |
| `/miruro/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro. Without `server` it takes the first one that plays |
| `/miruro/proxy?url=&ref=` | HLS proxy for the stream hosts that `/episode/sources` returned (`audio=en` makes English the default track). It also turns SRT and ASS subtitles into WebVTT |
| `/miruro/play?animeId=&ep=1` | Built-in player page |

## anilight

Anime ids are the site's slugs (`naruto-vnfq`). Lists have 24 titles per page, rankings 30. The first call to a ranking takes up to 12 seconds.

| Endpoint | Description |
|----------|-------------|
| `/anilight` | Home — spotlight, trending, top airing, most popular, latest episodes and upcoming |
| `/anilight/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/anilight/browse/:category?page=1` | `az-list`, `most-popular`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/anilight/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (popular titles, 5.5–6.5), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5), `classics` (TV from 2005 or earlier, 7.5+) |
| `/anilight/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/anilight/search?q=&page=1` | Keyword search |
| `/anilight/search/suggestion?q=` | Suggestions |
| `/anilight/anime/:animeId` | Full metadata in hianime's shape |
| `/anilight/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/anilight/anime/:animeId/seasons` | Franchise series and movies in watch order |
| `/anilight/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/anilight/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/anilight/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/anilight/anime/:animeId/recommendations` | Similar anime |
| `/anilight/episode/servers?animeId=&ep=1` | Sub/dub megaplay server lists |
| `/anilight/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro |
| `/anilight/proxy?url=&ref=` | HLS proxy |
| `/anilight/play?animeId=&ep=1` | Built-in player page |

## animotvslash

Anime ids are the site's slugs (`bleach`). Lists have 48 titles per page. The site has no schedule or season data that a server can read. Its score sort is not usable, so there are no rankings.

| Endpoint | Description |
|----------|-------------|
| `/animotvslash` | Home — spotlight, trending, top airing, most popular, most viewed (week/month), latest episodes and upcoming |
| `/animotvslash/browse/:category?page=1` | `az-list`, `most-popular`, `recently-updated`, `recently-added`, `top-airing`, `upcoming`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/animotvslash/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/animotvslash/search?q=&page=1` | Keyword search |
| `/animotvslash/search/suggestion?q=` | Suggestions |
| `/animotvslash/anime/:animeId` | Full metadata in hianime's shape |
| `/animotvslash/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/animotvslash/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/animotvslash/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/animotvslash/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/animotvslash/anime/:animeId/recommendations` | Similar anime |
| `/animotvslash/episode/servers?animeId=&ep=1` | Sub/dub megaplay server lists |
| `/animotvslash/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro |
| `/animotvslash/proxy?url=&ref=` | HLS proxy |
| `/animotvslash/play?animeId=&ep=1` | Built-in player page |

## animefrenzy

Anime ids are AniList ids (`20`). The site has no catalog, genre, schedule or recommendation pages, so those endpoints do not exist here.

| Endpoint | Description |
|----------|-------------|
| `/animefrenzy` | Home — spotlight, trending, most popular, latest episodes and upcoming |
| `/animefrenzy/search?q=&page=1` | Keyword search, 20 per page |
| `/animefrenzy/search/suggestion?q=` | Suggestions |
| `/animefrenzy/anime/:animeId` | Full metadata in hianime's shape |
| `/animefrenzy/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/animefrenzy/anime/:animeId/seasons` | Franchise series and movies in release order |
| `/animefrenzy/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/animefrenzy/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/animefrenzy/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/animefrenzy/episode/servers?animeId=&ep=1` | Sub/dub flixcloud server lists |
| `/animefrenzy/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro |
| `/animefrenzy/proxy?url=&key=` | HLS proxy |
| `/animefrenzy/play?animeId=&ep=1` | Built-in player page |

## anipm

The site blocks servers from reading its own playlists, so streams come from MegaPlay, found by AniList id. `server=anipm` (also the fallback) gives a link to anipm's own player (`type: "embed"`, `browserOnly: true`), which only opens in a browser tab, not in an iframe. Ids look like `naruto-958`; titles that are not out yet have none. Lists have 30 titles per page.

| Endpoint | Description |
|----------|-------------|
| `/anipm` | Home — spotlight, trending, top airing, most popular, most viewed (day/week/month), latest episodes and upcoming |
| `/anipm/schedule` | Release calendar for the next 7 days (UTC), plus airing and upcoming titles |
| `/anipm/browse/:category?page=1` | `az-list`, `most-popular`, `recently-added`, `top-airing`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/anipm/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `overrated` (popular titles, 5.5–6.5), `underrated` (TV, 7.5–8.5, best-known titles left out), `worst-rated` (TV under 5.5), `classics` (TV from 2005 or earlier, 7.5+) |
| `/anipm/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/anipm/search?q=&page=1` | Keyword search, every match on one page |
| `/anipm/search/suggestion?q=` | Suggestions |
| `/anipm/anime/:animeId` | Full metadata in hianime's shape |
| `/anipm/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/anipm/anime/:animeId/seasons` | Franchise series and movies in release order |
| `/anipm/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/anipm/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/anipm/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/anipm/episode/servers?animeId=&ep=1` | Sub/dub server lists |
| `/anipm/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro |
| `/anipm/proxy?url=&ref=` | HLS proxy |
| `/anipm/play?animeId=&ep=1` | Built-in player page |

## nexus

The site's own player sits behind a bot check, so streams come from MegaPlay, found by AniList id. `server=nexus` (also the fallback) gives a link to the episode on anime.nexus (`type: "embed"`, `browserOnly: true`). Ids are UUIDs. Lists have 48 titles per page, `most-popular` 24 (the site stops it at about 500 titles).

| Endpoint | Description |
|----------|-------------|
| `/nexus` | Home — spotlight, trending, top airing, most popular, most viewed (day/week/month) and latest episodes |
| `/nexus/schedule` | Weekly release calendar (UTC) without episode numbers, plus airing titles |
| `/nexus/browse/:category?page=1` | `az-list`, `most-popular`, `recently-added`, `top-airing`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/nexus/browse/:ranking?page=1` | Rankings: `top-rated` (8.5+), `worst-rated` (TV under 5.5). In name order |
| `/nexus/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/nexus/search?q=&page=1` | Keyword search |
| `/nexus/search/suggestion?q=` | Suggestions |
| `/nexus/anime/:animeId` | Full metadata in hianime's shape |
| `/nexus/anime/:animeId/episodes` | Episode list with episode ids and titles |
| `/nexus/anime/:animeId/seasons` | Related series and movies in release order |
| `/nexus/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/nexus/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/nexus/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/nexus/episode/servers?animeId=&ep=1` | Sub/dub server lists |
| `/nexus/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro |
| `/nexus/proxy?url=&ref=` | HLS and subtitle proxy |
| `/nexus/play?animeId=&ep=1` | Built-in player page |

## xanime

Ids look like `88514-one-piece`. Lists have 24 titles per page. Episodes have no titles.

| Endpoint | Description |
|----------|-------------|
| `/xanime` | Home — top airing, most popular and latest additions |
| `/xanime/schedule` | Release calendar for the next 7 days (UTC), plus airing titles |
| `/xanime/browse/:category?page=1` | `az-list`, `most-popular`, `recently-added`, `top-airing`, `tv`, `movie`, `ova`, `ona`, `special` |
| `/xanime/genre/:genre?page=1` | Titles by genre (`action`, `slice-of-life`, …) |
| `/xanime/search?q=&page=1` | Keyword search |
| `/xanime/search/suggestion?q=` | Suggestions |
| `/xanime/anime/:animeId` | Full metadata in hianime's shape |
| `/xanime/anime/:animeId/episodes` | Episode list with episode ids |
| `/xanime/anime/:animeId/characters?limit=` | Characters with voice actors, from AniList (at most 100) |
| `/xanime/anime/:animeId/art?charLimit=24` | Studios/producers, characters with voice actors, lead company |
| `/xanime/anime/:animeId/ids` | MAL, AniList, Kitsu, TMDB and IMDb ids (unknown ones are left out) |
| `/xanime/episode/servers?animeId=&ep=1` | Sub/dub server lists |
| `/xanime/episode/sources?animeId=&ep=1&server=&category=sub` | m3u8 + subtitles + intro/outro. Without `server` it takes xanime's own server if that has subtitles, else MegaPlay |
| `/xanime/proxy?url=&ref=` | HLS and subtitle proxy |
| `/xanime/play?animeId=&ep=1` | Built-in player page |

## Scrapling bridge

| Endpoint | Description |
|----------|-------------|
| `/scrapling/fetch?url=&js=&stealth=&proxy=&headers=&extract=&timeout=` | Fetch a page through the Python worker |

Parameters: `url` (required, http/https), `js` (`true` for browser rendering),
`stealth` (`true` for the anti-bot fetcher), `proxy`, `headers` (URL-encoded
JSON object), `extract` (URL-encoded JSON array of
`{"name","kind","selector","many"}` with `kind` of `css` or `xpath`),
`timeout` (seconds, default 25).

## Stream response

What `/episode/sources` returns:

| Field | Description |
|-------|-------------|
| `sources[].url` | The provider's direct `.m3u8`. It may need a `Referer` header or be tied to the server's IP address |
| `sources[].embeddedUrl` | The same playlist through this API's `/proxy`. Use this one in a browser |
| `sources[].proxyM3u8` | The built-in `/play` page for the episode (an HTML page, not a playlist) |
| `tracks` | Subtitles |
| `intro`, `outro` | Skip markers in seconds, where the provider supplies them |

A source with `browserOnly: true` is a link to the site's own player and is not a playlist.

## Error handling

| Status | Meaning |
|--------|---------|
| `400` | Missing or invalid parameters |
| `404` | Unknown route or provider (`/p/:id`) |
| `403` | Upstream refused (e.g. expired `anv` session — retry to re-bootstrap) |
| `500` | Upstream failure or internal error (`{"success":false,"error":"..."}`) |

Providers depend on live third-party sites; transient upstream failures surface
as `500`s and usually clear on retry or after the upstream recovers.
