<div align="center">

# Shirayuki Anime API

**One REST API for anime metadata, search and HLS streaming across 13 sites.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-22+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Framework: Hono](https://img.shields.io/badge/Hono-4.x-E36002?logo=hono&logoColor=white)](https://hono.dev)

[Quick start](#quick-start) · [Usage](#usage) · [API reference](docs/API.md) · [Deployment](#deployment) · [Contributing](#contributing)

<img src="docs/screenshots/explorer.png" alt="API explorer home page with a table of providers and the features each one supports" width="850">

</div>

## About

Shirayuki Anime API is a self-hosted server that reads 13 anime sites and returns
their data in one consistent JSON shape. It runs on Node.js with
[Hono](https://hono.dev), and needs no database and no build step.

## Features

- **One response shape.** Every provider returns the same envelope and field names, so clients can switch providers easily.
- **Automatic fallback.** The `hybrid` provider combines all the others. When one site is down or lacks a title, the next one answers.
- **Playable streams.** Streams are resolved on the server and served through a built-in HLS proxy that works with hls.js.
- **Rich metadata.** Search, schedules, seasons, characters, rankings, recommendations, and MAL, AniList, Kitsu, TMDB and IMDb ids. Coverage varies by provider.
- **Built-in explorer and player.** Browse and try every endpoint at `/`, and test any episode on a provider's `/play` page.
- **In-memory cache.** Metadata is kept for 5 minutes and stream sources for 60 seconds.

## Screenshots

| API explorer | Hybrid demo app |
|:---:|:---:|
| <img src="docs/screenshots/provider.png" alt="Explorer page of the Hybrid provider, listing endpoints with Try and Copy buttons"> | <img src="docs/screenshots/hybrid-demo.jpg" alt="Demo app home page with a spotlight banner and a row of trending anime"> |
| Every endpoint of a provider, ready to try | A small client built only on `/hybrid` ([source](hybrid-demo)) |

## Quick start

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/Anandadevnath/Shirayuki-Anime-API.git
cd Shirayuki-Anime-API
npm install
npm start
```

Check that it runs:

```bash
curl http://localhost:4000/health
# {"success":true}
```

Then open <http://localhost:4000> for the API explorer.

<details>
<summary><b>Optional: Python bridge</b></summary>

<br>

Only the `/scrapling` endpoint and `anv` streams need Python 3 with
[Scrapling](https://github.com/D4Vinci/Scrapling). For `anv` you can set
`ANV_COOKIE` instead.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/scrapling install   # browser binaries
```

The server finds `.venv` by itself. Set `SCRAPLING_PYTHON` to use another interpreter.

</details>

## Usage

Search for a title, list its episodes, then get a stream:

```bash
BASE=http://localhost:4000/api/v2/hybrid

# 1. Search
curl "$BASE/search?q=frieren"

# 2. List episodes, using an id from the search
curl "$BASE/anime/frieren-beyond-journeys-end-481/episodes"

# 3. Get a stream, using an episodeId from the list
curl "$BASE/episode/sources?episodeId=frieren-beyond-journeys-end-481~1&category=sub"
```

The last call returns (URLs shortened):

```json
{
  "success": true,
  "data": {
    "episodeId": "frieren-beyond-journeys-end-481~1",
    "category": "sub",
    "provider": "hianime",
    "server": "HiAnime HD-1",
    "quality": "1080p",
    "tracks": [{ "file": "http://localhost:4000/api/v2/...", "label": "English", "kind": "captions" }],
    "intro": { "start": 0, "end": 89 },
    "outro": { "start": 1460, "end": 1549 },
    "sources": [
      {
        "url": "https://.../master.m3u8",
        "type": "m3u8",
        "embeddedUrl": "http://localhost:4000/api/v2/hianime/proxy?url=...",
        "proxyM3u8": "http://localhost:4000/api/v2/hianime/play?..."
      }
    ]
  },
  "extractionTimeSec": 2.709
}
```

Give `sources[0].embeddedUrl` to your player. To watch without writing a client, open
<http://localhost:4000/api/v2/hybrid/play?animeEpisodeId=one-piece-1&ep=1>.

## Providers

Each provider is served under `/api/v2/<id>`.

| Provider | Id | Upstream | Notes |
|----------|----|----------|-------|
| **Hybrid** | `hybrid` | All of the below | Automatic fallback. The best starting point |
| **HiAnime** | `hianime` | hianime.at | Seasons, characters, rankings |
| **Anikoto** | `anikoto` | anikototv.to | Daily, weekly and monthly charts |
| **Animex** | `animex` | animex.one | GraphQL catalog, several stream servers |
| **Re:ANIME** | `reanime` | reanime.cz | Search filters, streams decrypted on the server |
| **anv** | `anv` | anv.to | Streams need Python or `ANV_COOKIE` |
| **anikage** | `anikage` | anikage.cc | View charts, multi-audio streams |
| **miruro** | `miruro` | miruro.cx | Many stream servers, soft subtitles |
| **anilight** | `anilight` | anilight.live | Schedule and rankings |
| **animotvslash** | `animotvslash` | animotvslash.org | View charts. No schedule, seasons or rankings |
| **animefrenzy** | `animefrenzy` | animefrenzy.cc | Home, search, details and streams only |
| **anipm** | `anipm` | anipm.pk | Charts and rankings. Streams through MegaPlay |
| **nexus** | `nexus` | anime.nexus | Weekly schedule, charts. Streams through MegaPlay |
| **xanime** | `xanime` | xanime.me | Schedule, streams with subtitles |

## API overview

All endpoints are `GET` and allow cross-origin requests. These are the main ones of `hybrid`:

| Endpoint | Description |
|----------|-------------|
| `/hybrid` | Home page sections |
| `/hybrid/search?q=` | Search |
| `/hybrid/browse/:category` | Categories and rankings |
| `/hybrid/genre/:genre` | Titles by genre |
| `/hybrid/schedule` | Release calendar for the next 7 days (UTC), merged from every provider |
| `/hybrid/anime/:animeId` | Details. Add `/episodes`, `/seasons`, `/characters`, `/art`, `/ids` or `/recommendations` for more |
| `/hybrid/episode/servers?episodeId=` | Available servers |
| `/hybrid/episode/sources?episodeId=` | Stream, subtitles and skip times |

The other providers follow the same paths where their site has the data, but some
parameter names differ. See the **[full API reference](docs/API.md)**, or
`/endpoints.json` for a machine-readable list.

Successful responses are `{ "success": true, "data": ..., "extractionTimeSec": 0.42 }`.
Errors are `{ "success": false, "error": "..." }` with a matching
[status code](docs/API.md#error-handling).

## Configuration

Set these in the environment or in a `.env` file. All are optional.

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | HTTP port |
| `NODE_ENV` | `development` | `development`, `production` or `test` |
| `ANV_COOKIE` | none | `shiro_watch` cookie of anv.to, for hosts without Python |
| `SCRAPLING_PYTHON` | auto-detected | Python interpreter for the Scrapling bridge |

## Deployment

With Docker:

```bash
docker build -t shirayuki-api .
docker run -p 4000:4000 shirayuki-api
```

For [Render](https://render.com), create a Blueprint from this repository.
[`render.yaml`](render.yaml) sets up a free web service with a health check.

Before you deploy, note that:

- The Docker image has no Python, so `/scrapling` does not work there and `anv` streams need `ANV_COOKIE`.
- The cache is kept in memory. Each instance has its own, and a restart clears it.
- Some sites block requests from cloud hosts, so a provider that works locally can fail once deployed.

## Project structure

```
├── index.js             # Entry point, mounts every router
├── src/
│   ├── <provider>/      # One folder per site
│   │   ├── _shared.js   #   Base URLs, headers, normalizers
│   │   ├── scraper/     #   Fetch and parse
│   │   ├── controllers/ #   Validation, caching, response envelope
│   │   └── router/      #   Routes
│   ├── hybrid/          # All providers behind one set of endpoints
│   ├── scrapling/       # Python bridge
│   ├── ui/              # API explorer and player pages
│   ├── utils/           # Shared helpers
│   └── config/          # Environment validation
├── scripts/             # Python worker and hybrid catalog builder
├── hybrid-demo/         # Demo client
└── docs/                # API reference and screenshots
```

## Contributing

Issues and pull requests are welcome.

```bash
npm run dev                              # restarts on every change
node --test src/hybrid/hybrid.test.js    # checks hybrid ids and matching
```

To add a provider:

1. Create `src/<name>/` with the structure shown above.
2. Register its router in `index.js`.
3. Add its endpoints to `src/ui/catalog.js` and `docs/API.md`.

[`AGENTS.md`](AGENTS.md) describes the architecture, the conventions and the quirks of
each site. When an endpoint fails, check the site first: the cause is often a change
there and not a bug here.

## Disclaimer

This project is for educational and personal use. It hosts no media, and it is not
affiliated with or endorsed by any of the sites it reads. Content and availability
depend on those sites. Respect their terms of service and the laws of your country.

## Acknowledgements

- [Hono](https://hono.dev), [Cheerio](https://cheerio.js.org) and [hls.js](https://github.com/video-dev/hls.js)
- [Scrapling](https://github.com/D4Vinci/Scrapling)
- [anime-offline-database](https://github.com/manami-project/anime-offline-database) (ODbL), used to match titles across providers
- [AniList](https://anilist.co) and [ani.zip](https://ani.zip) for cast data and external ids

## License

[MIT](LICENSE) © 2025 Ananda Dev Nath
