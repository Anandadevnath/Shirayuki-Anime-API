// Every provider and its endpoints. The explorer pages, the support table on "/" and
// /endpoints.json are all built from this list.

export const API_CATALOG = {
  name: 'Shirayuki Anime API',
  tagline: 'A unified anime API across multiple providers — listings, search, metadata & HLS streaming.',
  providers: [
    {
      id: 'hybrid',
      name: 'Hybrid',
      accent: '#facc15',
      source: 'all providers below, with automatic fallback',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/hybrid', desc: 'Spotlight, trending, featured, top-viewed & latest blocks. The lists hold what most providers share, and missing blocks are filled from the others.' },
            { label: 'Browse', path: '/api/v2/hybrid/browse/az-list?page=1', desc: 'Category pages (az-list, tv, movie, ova, top-airing, top-upcoming, recently-updated...).' },
            { label: 'Schedule', path: '/api/v2/hybrid/schedule', desc: 'Release calendar for the next 7 days (UTC), merged from every provider.' },
            { label: 'Anime details', path: '/api/v2/hybrid/anime/one-piece-1', desc: 'Details, with missing fields filled from other providers. Takes a HiAnime id, an AniList id (21) or provider~id.' },
            { label: 'Episodes', path: '/api/v2/hybrid/anime/one-piece-1/episodes', desc: 'Episode list. Each episodeId is all that servers and sources need.' },
            { label: 'Seasons', path: '/api/v2/hybrid/anime/one-piece-1/seasons', desc: 'Franchise seasons in order.' },
            { label: 'Characters', path: '/api/v2/hybrid/anime/one-piece-1/characters?limit=24', desc: 'Characters with voice actors.' },
            { label: 'Art', path: '/api/v2/hybrid/anime/one-piece-1/art', desc: 'Studios, producers, characters & lead company.' },
            { label: 'External IDs', path: '/api/v2/hybrid/anime/one-piece-1/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/hybrid/anime/one-piece-1/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/hybrid/browse/top-rated?page=1', desc: 'Scored 8.5 and up, most popular first.' },
            { label: 'Overrated', path: '/api/v2/hybrid/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/hybrid/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, leaving out the best-known ones.' },
            { label: 'Worst rated', path: '/api/v2/hybrid/browse/worst-rated?page=1', desc: 'TV series with the lowest scores, under 5.5.' },
            { label: 'Classics', path: '/api/v2/hybrid/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
            { label: 'Most popular', path: '/api/v2/hybrid/browse/most-popular?page=1', desc: 'Titles with the most AniList users, across all providers.' },
            { label: 'Most favorite', path: '/api/v2/hybrid/browse/most-favorite?page=1', desc: 'Titles with the most AniList favourites, across all providers.' },
            { label: 'Most watched', path: '/api/v2/hybrid/browse/most-watched?page=1', desc: 'Titles that the most AniList users watch or finished, across all providers.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/hybrid/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Genre', path: '/api/v2/hybrid/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Suggestions', path: '/api/v2/hybrid/search/suggestion?q=naruto', desc: 'Autocomplete suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/hybrid/episode/servers?episodeId=one-piece-1~1', desc: 'Auto, then every server of every provider that has the episode.' },
            { label: 'Episode sources', path: '/api/v2/hybrid/episode/sources?episodeId=one-piece-1~1&category=sub', desc: 'The best stream that really plays. Add server= to choose one.' },
          ],
        },
      ],
    },
    {
      id: 'hianime',
      name: 'HiAnime',
      accent: '#f472b6',
      site: 'https://hianime.at',
      source: 'hianime.at scrape + MegaPlay',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/hianime', desc: 'Spotlight, trending, featured blocks, top-viewed charts & latest sections.' },
            { label: 'Browse', path: '/api/v2/hianime/browse/az-list?page=1', desc: 'Curated / category listing pages (az-list, most-popular, tv, movie...).' },
            { label: 'Anime details', path: '/api/v2/hianime/anime/one-piece-1', desc: 'Synopsis, score, genres, rating & metadata from the detail page.' },
            { label: 'Episodes', path: '/api/v2/hianime/anime/one-piece-1/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Seasons', path: '/api/v2/hianime/anime/one-piece-1/seasons', desc: 'Franchise seasons derived from search: base-title, season markers, stable ordering.' },
            { label: 'Art (watching)', path: '/api/v2/hianime/anime/one-piece-1/art', desc: 'Bundle for the anime being watched: studios & producers, characters with voice actors, lead company.' },
            { label: 'External IDs', path: '/api/v2/hianime/anime/one-piece-1/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/hianime/anime/one-piece-1/recommendations', desc: 'Similar anime.' },
            { label: 'Schedule', path: '/api/v2/hianime/schedule', desc: 'Weekly release calendar: weekday-premiere buckets, upcoming premieres (date-sorted) and currently airing.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/hianime/browse/top-rated?page=1', desc: 'Scored 8.5 and up, most popular first.' },
            { label: 'Overrated', path: '/api/v2/hianime/browse/overrated?page=1', desc: 'Scored only 5.5 to 6.5, most popular first.' },
            { label: 'Underrated', path: '/api/v2/hianime/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, leaving out the best-known ones.' },
            { label: 'Worst rated', path: '/api/v2/hianime/browse/worst-rated?page=1', desc: 'TV series scored 4.5 to 5.5, most popular first.' },
            { label: 'Classics', path: '/api/v2/hianime/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 to 8.5, most popular first.' },
            { label: 'Most watched', path: '/api/v2/hianime/browse/most-watched?page=1', desc: 'Most viewed on HiAnime, by its own sort.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/hianime/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Genre', path: '/api/v2/hianime/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Suggestions', path: '/api/v2/hianime/search/suggestion?q=naruto', desc: 'Autocomplete suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/hianime/episode/servers?animeEpisodeId=one-piece-1&ep=1', desc: 'Available sub/dub servers (HD-1, HD-2) for an episode.' },
            { label: 'Episode sources', path: '/api/v2/hianime/episode/sources?animeEpisodeId=one-piece-1&ep=1&server=HD-1&category=sub', desc: 'Playable m3u8 + subtitle tracks via the MegaPlay AES-CBC resolver.' },
          ],
        },
      ],
    },
    {
      id: 'anikoto',
      name: 'Anikoto',
      accent: '#34d399',
      site: 'https://anikototv.to',
      source: 'anikototv.to scrape + MegaPlay',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/anikoto', desc: 'Spotlight, latest-episodes, upcoming, new-release, recently-added, latest-completed & top Day/Week/Month rankings.' },
            { label: 'Schedule', path: '/api/v2/anikoto/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Genre', path: '/api/v2/anikoto/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Browse', path: '/api/v2/anikoto/browse/az-list?page=1', desc: 'Upstream listing pages (az-list, most-viewed, latest-updated, new-release, ...).' },
            { label: 'Anime details', path: '/api/v2/anikoto/anime/naruto-eybxz', desc: 'Synopsis, genres, studios, producers, premiere, score & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/anikoto/anime/naruto-eybxz/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Seasons', path: '/api/v2/anikoto/anime/that-time-i-got-reincarnated-as-a-slime-season-4-0u851/seasons', desc: 'Franchise seasons and movies in order.' },
            { label: 'Characters', path: '/api/v2/anikoto/anime/naruto-eybxz/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/anikoto/anime/naruto-eybxz/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/anikoto/anime/naruto-eybxz/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/anikoto/anime/naruto-eybxz/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/anikoto/browse/top-rated?page=1', desc: 'Scored 8.5 and up among the 600 most viewed titles, most viewed first.' },
            { label: 'Overrated', path: '/api/v2/anikoto/browse/overrated?page=1', desc: 'Scored only 5.5 to 6.5 among the 600 most viewed titles, most viewed first.' },
            { label: 'Underrated', path: '/api/v2/anikoto/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5 that rank only 1,201 to 1,500 by views.' },
            { label: 'Worst rated', path: '/api/v2/anikoto/browse/worst-rated?page=1', desc: 'TV series scored under 5.5, lowest score first.' },
            { label: 'Classics', path: '/api/v2/anikoto/browse/classics?page=1', desc: 'TV series from 2005 or earlier, highest score first.' },
            { label: 'Most watched', path: '/api/v2/anikoto/browse/most-watched?page=1', desc: 'Most viewed on Anikoto, by its own sort.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/anikoto/search?q=naruto&page=1', desc: 'Keyword search (Anikoto /filter).' },
            { label: 'Suggestions', path: '/api/v2/anikoto/search/suggestion?q=naruto', desc: 'Search-style suggestions (filter page top results).' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/anikoto/episode/servers?animeId=naruto-eybxz&ep=1', desc: 'Available sub/dub servers (HD-1, Vidstream-1, Vidstream-2) for an episode.' },
            { label: 'Episode sources', path: '/api/v2/anikoto/episode/sources?animeId=naruto-eybxz&ep=1&server=Vidstream-2&category=sub', desc: 'Playable m3u8 + subtitle tracks via the MegaPlay AES-CBC resolver.' },
          ],
        },
      ],
    },
    {
      id: 'animex',
      name: 'Animex',
      accent: '#60a5fa',
      site: 'https://animex.one',
      source: 'animex.one GraphQL + pp player API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/animex', desc: 'Spotlight, trending, top airing, most popular, most favorite, latest episodes, recently added & upcoming.' },
            { label: 'Anime details', path: '/api/v2/animex/anime/naruto-20', desc: 'Synopsis, score, genres, studios, air dates, sub/dub counts & related titles.' },
            { label: 'Episodes', path: '/api/v2/animex/anime/naruto-20/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/animex/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/animex/browse/most-popular?page=1', desc: 'az-list, most-popular, most-favorite, recently-added, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/animex/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/animex/anime/naruto-20/seasons', desc: 'Franchise series and movies in order.' },
            { label: 'Characters', path: '/api/v2/animex/anime/naruto-20/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/animex/anime/naruto-20/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/animex/anime/naruto-20/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/animex/anime/naruto-20/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/animex/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/animex/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/animex/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/animex/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/animex/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/animex/search?q=naruto&page=1', desc: 'Keyword search over the site catalog (GraphQL catalogAnime). q optional — omit for full-catalog pagination.' },
            { label: 'Suggestions', path: '/api/v2/animex/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/animex/episode/servers?animeId=naruto-20&ep=1', desc: 'Available sub/dub providers (Nero, Yuki, Zuna...) for an episode.' },
            { label: 'Episode sources', path: '/api/v2/animex/episode/sources?animeId=naruto-20&ep=1&server=nero&category=sub', desc: 'Playable m3u8 + subtitle tracks + intro/outro chapters.' },
          ],
        },
      ],
    },
    {
      id: 'reanime',
      name: 'Re:ANIME',
      accent: '#f59e0b',
      site: 'https://reanime.cz',
      source: 'reanime.cz public JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/reanime', desc: 'Spotlight, trending, top airing, most popular, latest episodes, recently added & upcoming.' },
            { label: 'Anime details', path: '/api/v2/reanime/anime/go-lion-4q2k84', desc: 'Synopsis, score, genres, studios, air dates, sub/dub counts & related titles.' },
            { label: 'Episodes', path: '/api/v2/reanime/anime/go-lion-4q2k84/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/reanime/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/reanime/browse/most-popular?page=1', desc: 'most-popular, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/reanime/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/reanime/anime/naruto-bjfend/seasons', desc: 'Franchise series and movies in order.' },
            { label: 'Characters', path: '/api/v2/reanime/anime/naruto-bjfend/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/reanime/anime/naruto-bjfend/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/reanime/anime/naruto-bjfend/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/reanime/anime/naruto-bjfend/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/reanime/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/reanime/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/reanime/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/reanime/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/reanime/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/reanime/search?q=naruto', desc: 'Keyword search; filters: format, status, season, year, genre.' },
            { label: 'Suggestions', path: '/api/v2/reanime/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/reanime/episode/servers?animeId=naruto-bjfend&ep=1', desc: 'Sub/dub flixcloud servers (HD-1, HD-2) with embed links.' },
            { label: 'Episode sources', path: '/api/v2/reanime/episode/sources?animeId=naruto-bjfend&ep=1&server=HD-1&category=sub', desc: 'hianime-shaped response with a real server-resolved m3u8 (WASM de-obfuscation + XOR-decrypted playlist) and a proxied proxyM3u8.' },
            { label: 'Player page', path: '/api/v2/reanime/play?animeId=naruto-bjfend&ep=1&server=HD-1&category=sub', desc: 'Built-in HLS player that re-resolves the sources and plays the reanime proxyM3u8 through hls.js.' },
          ],
        },
      ],
    },
    {
      id: 'anv',
      name: 'anv',
      accent: '#22c55e',
      site: 'https://anv.to',
      source: 'anv.to catalog API + Scrapling session cookie',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/anv', desc: 'Spotlight, trending, top airing, most popular, latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/anv/anime/naruto-eybxz', desc: 'Synopsis, score, genres, studios & episode count.' },
            { label: 'Episodes', path: '/api/v2/anv/anime/naruto-eybxz/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/anv/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/anv/browse/most-popular?page=1', desc: 'az-list, most-popular, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/anv/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/anv/anime/naruto-eybxz/seasons', desc: 'Franchise series and movies in order.' },
            { label: 'Characters', path: '/api/v2/anv/anime/naruto-eybxz/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/anv/anime/naruto-eybxz/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/anv/anime/naruto-eybxz/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/anv/anime/naruto-eybxz/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/anv/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/anv/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/anv/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/anv/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/anv/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/anv/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/anv/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/anv/episode/servers?animeId=naruto-eybxz&ep=1', desc: 'hianime-shaped sub/dub server lists (Orange/Pear/Banana). Pass a serverId or name as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/anv/episode/sources?animeId=naruto-eybxz&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, AniSkip intro/outro, proxied proxyM3u8. First call launches a stealth browser for the session cookie (~4s).' },
          ],
        },
      ],
    },
    {
      id: 'anikage',
      name: 'anikage',
      accent: '#f97316',
      site: 'https://anikage.cc',
      source: 'anikage.cc JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/anikage', desc: 'Spotlight, trending, top airing, most popular, most viewed (day/week), latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/anikage/anime/kryiqaEgBJ', desc: 'Synopsis, scores, genres, studios, relations & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/anikage/anime/kryiqaEgBJ/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/anikage/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/anikage/browse/most-popular?page=1', desc: 'az-list, most-popular, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/anikage/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/anikage/anime/kryiqaEgBJ/seasons', desc: 'Franchise series and movies in order.' },
            { label: 'Characters', path: '/api/v2/anikage/anime/kryiqaEgBJ/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/anikage/anime/kryiqaEgBJ/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/anikage/anime/kryiqaEgBJ/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/anikage/anime/kryiqaEgBJ/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/anikage/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/anikage/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/anikage/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/anikage/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/anikage/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/anikage/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/anikage/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/anikage/episode/servers?animeId=kryiqaEgBJ&ep=1', desc: 'Sub/dub servers (Koto, Rai, Kite, Ken) without embed-only ones. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/anikage/episode/sources?animeId=kryiqaEgBJ&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist. Without ?server= it takes the first server that plays.' },
          ],
        },
      ],
    },
    {
      id: 'miruro',
      name: 'miruro',
      accent: '#14b8a6',
      site: 'https://www.miruro.cx',
      source: 'miruro.cx JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/miruro', desc: 'Spotlight, trending, top airing, most popular, latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/miruro/anime/154587', desc: 'Synopsis, scores, genres, studios, relations & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/miruro/anime/154587/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/miruro/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/miruro/browse/most-popular?page=1', desc: 'az-list, most-popular, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/miruro/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/miruro/anime/154587/seasons', desc: 'Franchise series and movies in order.' },
            { label: 'Characters', path: '/api/v2/miruro/anime/154587/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/miruro/anime/154587/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/miruro/anime/154587/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/miruro/anime/154587/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/miruro/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/miruro/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.4.' },
            { label: 'Underrated', path: '/api/v2/miruro/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.4, best-known titles left out. The first call takes about 15s.' },
            { label: 'Worst rated', path: '/api/v2/miruro/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/miruro/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/miruro/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/miruro/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/miruro/episode/servers?animeId=154587&ep=1', desc: 'Sub/dub servers without embed-only ones. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/miruro/episode/sources?animeId=154587&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist. Without ?server= it takes the first server that plays.' },
          ],
        },
      ],
    },
    {
      id: 'anilight',
      name: 'anilight',
      accent: '#eab308',
      site: 'https://anilight.live',
      source: 'anilight.live JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/anilight', desc: 'Spotlight, trending, top airing, most popular, latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/anilight/anime/naruto-vnfq', desc: 'Synopsis, score, genres, studios, relations & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/anilight/anime/naruto-vnfq/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/anilight/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/anilight/browse/most-popular?page=1', desc: 'az-list, most-popular, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/anilight/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/anilight/anime/naruto-vnfq/seasons', desc: 'Franchise series and movies in watch order.' },
            { label: 'Characters', path: '/api/v2/anilight/anime/naruto-vnfq/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/anilight/anime/naruto-vnfq/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/anilight/anime/naruto-vnfq/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/anilight/anime/naruto-vnfq/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/anilight/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/anilight/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/anilight/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/anilight/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/anilight/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/anilight/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/anilight/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/anilight/episode/servers?animeId=naruto-vnfq&ep=1', desc: 'Sub/dub megaplay servers. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/anilight/episode/sources?animeId=naruto-vnfq&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist.' },
          ],
        },
      ],
    },
    {
      id: 'animotvslash',
      name: 'animotvslash',
      accent: '#ef4444',
      site: 'https://animotvslash.org',
      source: 'animotvslash.org HTML scrape',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/animotvslash', desc: 'Spotlight, trending, top airing, most popular, most viewed (week/month), latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/animotvslash/anime/bleach', desc: 'Synopsis, score, genres, studios & episode count.' },
            { label: 'Episodes', path: '/api/v2/animotvslash/anime/bleach/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Browse', path: '/api/v2/animotvslash/browse/most-popular?page=1', desc: 'az-list, most-popular, recently-updated, recently-added, top-airing, upcoming, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/animotvslash/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Characters', path: '/api/v2/animotvslash/anime/bleach/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/animotvslash/anime/bleach/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/animotvslash/anime/bleach/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
            { label: 'Recommendations', path: '/api/v2/animotvslash/anime/bleach/recommendations', desc: 'Similar anime.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/animotvslash/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/animotvslash/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/animotvslash/episode/servers?animeId=bleach&ep=1', desc: 'Sub/dub megaplay servers. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/animotvslash/episode/sources?animeId=bleach&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist.' },
          ],
        },
      ],
    },
    {
      id: 'animefrenzy',
      name: 'animefrenzy',
      accent: '#ec4899',
      site: 'https://animefrenzy.cc',
      source: 'animefrenzy.cc pages + search API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/animefrenzy', desc: 'Spotlight, trending, most popular, latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/animefrenzy/anime/20', desc: 'Synopsis, score, genres, studios, relations & episode count.' },
            { label: 'Episodes', path: '/api/v2/animefrenzy/anime/20/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Seasons', path: '/api/v2/animefrenzy/anime/20/seasons', desc: 'Franchise series and movies in release order.' },
            { label: 'Characters', path: '/api/v2/animefrenzy/anime/20/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/animefrenzy/anime/20/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/animefrenzy/anime/20/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/animefrenzy/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/animefrenzy/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/animefrenzy/episode/servers?animeId=20&ep=1', desc: 'Sub/dub flixcloud servers. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/animefrenzy/episode/sources?animeId=20&ep=1&category=sub', desc: 'hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist.' },
          ],
        },
      ],
    },
    {
      id: 'anipm',
      name: 'anipm',
      accent: '#84cc16',
      site: 'https://anipm.pk',
      source: 'anipm.pk JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/anipm', desc: 'Spotlight, trending, top airing, most popular, most viewed (day/week/month), latest episodes & upcoming.' },
            { label: 'Anime details', path: '/api/v2/anipm/anime/naruto-958', desc: 'Synopsis, score, genres, studios, relations & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/anipm/anime/naruto-958/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/anipm/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing & upcoming titles.' },
            { label: 'Browse', path: '/api/v2/anipm/browse/most-popular?page=1', desc: 'az-list, most-popular, recently-added, top-airing, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/anipm/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/anipm/anime/naruto-958/seasons', desc: 'Franchise series and movies in release order.' },
            { label: 'Characters', path: '/api/v2/anipm/anime/naruto-958/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/anipm/anime/naruto-958/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/anipm/anime/naruto-958/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/anipm/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Overrated', path: '/api/v2/anipm/browse/overrated?page=1', desc: 'Popular titles scored only 5.5 to 6.5.' },
            { label: 'Underrated', path: '/api/v2/anipm/browse/underrated?page=1', desc: 'TV series scored 7.5 to 8.5, best-known titles left out.' },
            { label: 'Worst rated', path: '/api/v2/anipm/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
            { label: 'Classics', path: '/api/v2/anipm/browse/classics?page=1', desc: 'TV series from 2005 or earlier scored 7.5 and up.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/anipm/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/anipm/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/anipm/episode/servers?animeId=one-piece-1642&ep=1', desc: 'Sub/dub servers. Pass a serverId as ?server= to Episode sources.' },
            { label: 'Episode sources', path: '/api/v2/anipm/episode/sources?animeId=one-piece-1642&ep=1&category=sub', desc: "hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist." },
          ],
        },
      ],
    },
    {
      id: 'nexus',
      name: 'nexus',
      accent: '#6366f1',
      site: 'https://anime.nexus',
      source: 'anime.nexus JSON API',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/nexus', desc: 'Spotlight, trending, top airing, most popular, most viewed (day/week/month) & latest episodes.' },
            { label: 'Anime details', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a', desc: 'Synopsis, score, genres, studios, relations & episode count.' },
            { label: 'Episodes', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a/episodes', desc: 'Full episode list with episode ids, plus titles where upstream has them.' },
            { label: 'Schedule', path: '/api/v2/nexus/schedule', desc: 'Weekly release calendar (UTC) without episode numbers, plus airing titles.' },
            { label: 'Browse', path: '/api/v2/nexus/browse/most-popular?page=1', desc: 'az-list, most-popular, recently-added, top-airing, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/nexus/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Seasons', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a/seasons', desc: 'Related series and movies in release order.' },
            { label: 'Characters', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/nexus/anime/998f3c18-365d-4e07-bbfc-f904eacd7a7a/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
          ],
        },
        {
          title: 'Rankings',
          items: [
            { label: 'Top rated', path: '/api/v2/nexus/browse/top-rated?page=1', desc: 'Scored 8.5 and up.' },
            { label: 'Worst rated', path: '/api/v2/nexus/browse/worst-rated?page=1', desc: 'TV series scored under 5.5.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/nexus/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/nexus/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/nexus/episode/servers?animeId=998f3c18-365d-4e07-bbfc-f904eacd7a7a&ep=1', desc: "Sub/dub servers. Pass a serverId as ?server= to Episode sources." },
            { label: 'Episode sources', path: '/api/v2/nexus/episode/sources?animeId=998f3c18-365d-4e07-bbfc-f904eacd7a7a&ep=1&category=sub', desc: "hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist." },
          ],
        },
      ],
    },
    {
      id: 'xanime',
      name: 'xanime',
      accent: '#0ea5e9',
      site: 'https://xanime.me',
      source: 'xanime.me HTML scrape',
      groups: [
        {
          title: 'Listings',
          items: [
            { label: 'Home', path: '/api/v2/xanime', desc: 'Top airing, most popular & latest additions.' },
            { label: 'Anime details', path: '/api/v2/xanime/anime/88514-one-piece', desc: 'Synopsis, MAL score, genres, studios & sub/dub counts.' },
            { label: 'Episodes', path: '/api/v2/xanime/anime/88514-one-piece/episodes', desc: 'Full episode list with episode ids.' },
            { label: 'Schedule', path: '/api/v2/xanime/schedule', desc: 'Release calendar for the next 7 days (UTC), plus airing titles.' },
            { label: 'Browse', path: '/api/v2/xanime/browse/most-popular?page=1', desc: 'az-list, most-popular, recently-added, top-airing, tv, movie, ova, ona, special.' },
            { label: 'Genre', path: '/api/v2/xanime/genre/action?page=1', desc: 'Titles by genre.' },
            { label: 'Characters', path: '/api/v2/xanime/anime/88514-one-piece/characters?limit=24', desc: 'Characters with voice actors, from AniList.' },
            { label: 'Art', path: '/api/v2/xanime/anime/88514-one-piece/art', desc: 'Studios/producers, characters with voice actors & lead company.' },
            { label: 'External IDs', path: '/api/v2/xanime/anime/88514-one-piece/ids', desc: 'MAL, AniList, Kitsu, TMDB & IMDb ids.' },
          ],
        },
        {
          title: 'Search',
          items: [
            { label: 'Search', path: '/api/v2/xanime/search?q=naruto&page=1', desc: 'Keyword search.' },
            { label: 'Suggestions', path: '/api/v2/xanime/search/suggestion?q=naruto', desc: 'Autocomplete-style suggestions.' },
          ],
        },
        {
          title: 'Streaming',
          items: [
            { label: 'Episode servers', path: '/api/v2/xanime/episode/servers?animeId=88514-one-piece&ep=1', desc: "Sub/dub servers. Pass a serverId as ?server= to Episode sources." },
            { label: 'Episode sources', path: '/api/v2/xanime/episode/sources?animeId=88514-one-piece&ep=1&category=sub', desc: "hianime-shaped response: m3u8 link, subtitle tracks, intro/outro and a proxied playlist." },
          ],
        },
      ],
    },
  ],
};
