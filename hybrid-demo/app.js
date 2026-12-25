import { parseHash, toHash, chunk, skipAt, labelServers, pickTrack } from './lib.js';

const API = 'http://localhost:4000/api/v2/hybrid';
const EPISODES_PER_RANGE = 100;
const SVG = 'http://www.w3.org/2000/svg';

const view = document.getElementById('view');
const status = document.getElementById('status');
const enc = encodeURIComponent;

// Titles are scraped, so text only ever goes in as text nodes.
const h = (tag, props = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key in el && key !== 'list') el[key] = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((child) => child != null && child !== false));
  return el;
};

// ---- API ---------------------------------------------------------------------

const get = async (path, signal) => {
  const row = h('li', {}, h('code', {}, `/hybrid${path}`), h('span', {}, 'waiting'));
  status.querySelector('ul').append(row);
  const start = performance.now();
  const finish = (text, state) => {
    row.lastChild.textContent = `${text}, ${((performance.now() - start) / 1000).toFixed(1)} s`;
    row.dataset.state = state;
  };
  try {
    const res = await fetch(API + path, { signal });
    const body = await res.json();
    if (!body.success) throw new Error(body.error || `The API answered ${res.status}`);
    finish(body.data.provider ? `from ${body.data.provider}` : 'done', 'ok');
    return body.data;
  } catch (error) {
    if (error.name === 'AbortError') {
      finish('cancelled', 'cancelled');
      throw error;
    }
    finish('failed', 'failed');
    if (error instanceof TypeError) {
      throw new Error('The API at localhost:4000 does not answer. Start it with "npm run dev" in Shirayuki-Anime-API.');
    }
    throw error;
  }
};

// ---- shared pieces -------------------------------------------------------------

const ICONS = {
  play: 'M8 5v14l11-7z',
  sub: 'M3 5h18v14H3zM7 11h4M7 15h7M14 11h3',
  dub: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3M5 11a7 7 0 0 0 14 0M12 18v3',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9z',
};
const icon = (name) => {
  const svg = document.createElementNS(SVG, 'svg');
  const path = document.createElementNS(SVG, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon ${name}`);
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
};

const image = (src, className) => {
  if (!src) return h('div', { className });
  const img = h('img', { className, src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
  img.addEventListener('error', () => img.replaceWith(h('div', { className })), { once: true });
  return img;
};

const badge = (name, value, label) => value > 0 && h('span', { className: 'badge', title: label }, icon(name), h('span', { className: 'sr' }, `${label}: `), String(value));
const badges = ({ rating, malScore, episodes = {} }, withScore = true) => [
  withScore && badge('star', malScore || rating, 'Score'),
  badge('sub', episodes.sub, 'Subbed episodes'),
  badge('dub', episodes.dub, 'Dubbed episodes'),
];

const card = (anime) =>
  h('a', { className: 'card', href: toHash('anime', anime.id) },
    h('div', { className: 'cover' },
      image(anime.poster, 'poster'),
      h('div', { className: 'score' }, badge('star', anime.rating, 'Score')),
      h('div', { className: 'badges' }, badges(anime, false))),
    h('strong', {}, anime.title));

const grid = (list) => h('div', { className: 'grid' }, list.map(card));
const row = (title, list, all) =>
  list?.length > 0 && h('section', {},
    h('div', { className: 'head' }, h('h2', {}, title), all && h('a', { className: 'more', href: all }, 'View all')),
    h('div', { className: 'shelf', tabIndex: 0, role: 'group', ariaLabel: title }, list.map(card)));

// A small poster beside a title: seasons, similar anime and the schedule.
const strip = ({ id, title, poster, type, episodes, isCurrent }, ...details) =>
  h('a', { className: 'strip', href: toHash('anime', id), 'aria-current': isCurrent && 'true' },
    image(poster, 'thumb'),
    h('div', {}, h('strong', {}, title), details.length ? details : h('small', {}, [type, episodes?.sub > 0 && `${episodes.sub} episodes`].filter(Boolean).join(', '))));

const notice = (message, label, action) =>
  h('div', { className: 'notice', role: 'alert' }, h('p', {}, message),
    label && h('button', { type: 'button', onclick: action }, label));

// Buttons of which one is chosen. `labels` maps a value to its text.
const tabs = (labels, chosen, choose, name) => {
  const bar = h('div', { className: 'tabs', role: 'group', ariaLabel: name }, Object.entries(labels).map(([value, label]) =>
    h('button', {
      type: 'button',
      ariaPressed: String(value === chosen),
      onclick: (event) => {
        for (const button of bar.children) button.ariaPressed = String(button === event.currentTarget);
        choose(value);
      },
    }, label)));
  return bar;
};

// A box that fills itself, so slow parts never hold up the page. Only the newest `fill` counts.
const slot = (signal, className) => {
  const box = h('div', { className });
  let turn = 0;
  const fill = async (load, draw) => {
    const mine = ++turn;
    const show = (...content) => { if (mine === turn && !signal.aborted) box.replaceChildren(...content.flat().filter(Boolean)); };
    show(h('p', { className: 'loading' }, 'Loading'));
    try {
      show(draw(await load()));
    } catch (error) {
      show(notice(error.message, 'Try again', () => fill(load, draw)));
    }
  };
  return { box, fill };
};

// ---- views: each gets the route parts and a signal that ends with the view ------

const hero = (list) => {
  const box = h('section', { className: 'hero', ariaLabel: 'Spotlight' });
  const show = (index) => {
    const lead = list[index];
    box.replaceChildren(
      image(lead.banner || lead.poster, 'banner'),
      h('div', { className: 'lead' },
        h('h1', {}, lead.title),
        h('div', { className: 'meta' }, lead.type && h('span', { className: 'badge' }, lead.type), badges(lead)),
        h('p', {}, lead.description || ''),
        h('div', { className: 'actions' },
          h('a', { className: 'button main', href: toHash('watch', lead.id) }, icon('play'), 'Play'),
          h('a', { className: 'button', href: toHash('anime', lead.id) }, 'More info'))),
      h('div', { className: 'picks' }, list.map((item, i) =>
        h('button', { type: 'button', title: item.title, ariaLabel: `Show ${item.title}`, ariaPressed: String(i === index), onclick: () => { show(i); box.querySelectorAll('.picks button')[i].focus(); } }))));
  };
  show(0);
  return box;
};

const rank = (anime, index) =>
  h('li', {},
    h('span', { className: 'place' }, String(anime.rank || index + 1)),
    image(anime.poster, 'thumb'),
    h('div', {}, h('a', { href: toHash('anime', anime.id) }, anime.title), h('div', { className: 'meta' }, badges(anime))),
    h('a', { className: 'round', href: toHash('watch', anime.id), ariaLabel: `Play ${anime.title}` }, icon('play')));

const PERIODS = { day: 'Today', week: 'Week', month: 'Month' };
const DISCOVER = { 'top-airing': 'Airing', 'most-popular': 'Popular', 'top-rated': 'Top rated' };

const home = async (_, signal) => {
  const data = await get('', signal);
  const spotlight = (data.spotlight || []).slice(0, 8);
  const { 'Latest Episode': latest, 'Top Upcoming': upcoming } = data.sections || {};

  const discover = slot(signal);
  const all = h('a', { className: 'more' }, 'View all');
  const showList = (category) => {
    all.href = toHash('browse', category, 1);
    discover.fill(() => get(`/browse/${category}?page=1`, signal), ({ results }) => grid(results.slice(0, 20)));
  };
  showList('top-airing');

  const periods = Object.fromEntries(Object.entries(PERIODS).filter(([key]) => data.topViewed?.[key]?.length));
  const [first] = Object.keys(periods);
  const top = h('ol', { className: 'ranks' });
  const showTop = (period) => top.replaceChildren(...data.topViewed[period].slice(0, 10).map(rank));
  if (first) showTop(first);

  return [
    spotlight.length > 0 && hero(spotlight),
    row('Trending now', data.trending),
    h('div', { className: first ? 'split' : '' },
      h('section', {}, h('div', { className: 'head' }, h('h2', {}, 'Discover'), tabs(DISCOVER, 'top-airing', showList, 'Discover list'), all), discover.box),
      first && h('section', {}, h('div', { className: 'head' }, h('h2', {}, 'Top anime'), tabs(periods, first, showTop, 'Period')), top)),
    row('Latest episodes', latest),
    row('Upcoming', upcoming, toHash('browse', 'top-upcoming', 1)),
  ];
};

const LISTS = {
  'most-popular': 'Popular', 'top-rated': 'Top rated', 'top-airing': 'Airing', 'top-upcoming': 'Upcoming', 'most-favorite': 'Favorites',
  'most-watched': 'Most watched', underrated: 'Underrated', overrated: 'Overrated', 'worst-rated': 'Worst rated', classics: 'Classics',
  tv: 'TV', movie: 'Movies', ova: 'OVA', ona: 'ONA', special: 'Specials', 'az-list': 'All titles',
};
const GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'];
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const listing = async ({ title, path, link, page, q = '', category, genre }, signal) => {
  const current = Number(page) || 1;
  const input = h('input', { type: 'search', name: 'q', value: q, placeholder: 'Search anime', ariaLabel: 'Search anime', required: true });
  const search = h('form', { role: 'search', className: 'search', onsubmit: (event) => {
    event.preventDefault();
    if (input.value.trim()) location.hash = toHash('search', input.value.trim(), 1);
  } }, input, h('button', { className: 'main' }, 'Search'));
  const picker = h('select', { ariaLabel: 'Genre', onchange: () => { if (picker.value) location.hash = toHash('genre', picker.value, 1); } },
    h('option', { value: '' }, 'Genre'),
    GENRES.map((name) => h('option', { value: slug(name), selected: slug(name) === genre }, name)));
  const { box, fill } = slot(signal, 'stack');
  fill(() => get(`${path}${path.includes('?') ? '&' : '?'}page=${current}`, signal), ({ results = [], pagination = {} }) => [
    results.length ? grid(results) : notice('Nothing found. Try another spelling, or the Japanese title.'),
    h('nav', { className: 'pager', ariaLabel: 'Pages' },
      current > 1 && h('a', { className: 'button', href: link(current - 1) }, 'Previous page'),
      (current > 1 || pagination.hasNextPage) && h('span', {}, `Page ${current}${pagination.totalPages ? ` of ${pagination.totalPages}` : ''}`),
      pagination.hasNextPage && h('a', { className: 'button', href: link(current + 1) }, 'Next page')),
  ]);
  if (title === 'Search') setTimeout(() => input.focus());
  return [
    h('div', { className: 'stack' },
      h('h1', {}, title),
      search,
      h('div', { className: 'chips' },
        Object.entries(LISTS).map(([key, label]) => h('a', { className: 'chip', href: toHash('browse', key, 1), 'aria-current': key === category && 'page' }, label)),
        picker)),
    box,
  ];
};

const browse = ([category = 'most-popular', page], signal) =>
  listing({ title: LISTS[category] || category, path: `/browse/${enc(category)}`, link: (p) => toHash('browse', category, p), page, category }, signal);

const genre = ([name = '', page], signal) =>
  listing({ title: GENRES.find((item) => slug(item) === name) || name, path: `/genre/${enc(name)}`, link: (p) => toHash('genre', name, p), page, genre: name }, signal);

// Without a term this is the search page, with popular titles under the box.
const search = ([q, page], signal) =>
  q
    ? listing({ title: `Results for “${q}”`, path: `/search?q=${enc(q)}`, link: (p) => toHash('search', q, p), page, q }, signal)
    : listing({ title: 'Search', path: '/browse/most-popular', link: (p) => toHash('browse', 'most-popular', p) }, signal);

const schedule = async (_, signal) => {
  const { week = [] } = await get('/schedule', signal);
  const list = h('div', { className: 'strips wide' });
  const show = (day) => {
    const { items = [] } = week.find((entry) => entry.day === day) || {};
    list.replaceChildren(...(items.length
      ? items.map((item) => strip(item, h('small', {}, item.episodeNumber || item.type || ''), h('span', { className: 'time' }, item.airTime || 'Time not known')))
      : [h('p', {}, 'Nothing is listed for this day.')]));
  };
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const start = week.some(({ day }) => day === today) ? today : week[0]?.day;
  show(start);
  const days = tabs(Object.fromEntries(week.map(({ day, items }) => [day, h('span', {}, h('b', {}, day), h('small', {}, `${items.length} shows`))])), start, show, 'Day');
  days.classList.add('days');
  return [h('div', { className: 'head' }, h('h1', {}, 'Schedule'),
    h('small', {}, 'Days and times are in UTC')),
  week.length ? days : notice('No provider has a schedule right now.', 'Try again', render), list];
};

// Long shows are split into ranges, because One Piece has over 1100 episodes.
const episodeList = (animeId, episodes, currentId) => {
  if (!episodes.length) return h('section', {}, h('h2', {}, 'Episodes'), notice('No episodes are out yet.'));
  const ranges = chunk(episodes, EPISODES_PER_RANGE);
  const list = h('ol', { className: 'episodes' });
  const show = (index) => {
    list.replaceChildren(...ranges[index].map(({ episode, episodeId, title }) =>
      h('li', {}, h('a', { href: toHash('watch', animeId, episodeId), 'aria-current': episodeId === currentId && 'page' },
        h('span', { className: 'number' }, String(episode)), h('span', {}, title || `Episode ${episode}`)))));
    list.scrollTop = 0;
  };
  const start = Math.max(0, ranges.findIndex((range) => range.some((item) => item.episodeId === currentId)));
  show(start);
  return h('section', {},
    h('div', { className: 'head' }, h('h2', {}, 'Episodes'), h('span', { className: 'count' }, String(episodes.length))),
    ranges.length > 1 && tabs(Object.fromEntries(ranges.map((range, i) => [`r${i}`, `${range[0].episode}-${range.at(-1).episode}`])), `r${start}`, (key) => show(Number(key.slice(1))), 'Episode range'),
    list);
};

const loadSeasons = (id, signal) => () => get(`/anime/${enc(id)}/seasons`, signal);
const drawSeasons = ({ seasons = [] }) => seasons.length ? h('div', { className: 'strips' }, seasons.map((item) => strip(item))) : h('p', {}, 'No other seasons.');
const loadSimilar = (id, signal) => () => get(`/anime/${enc(id)}/recommendations`, signal);

const person = ({ name, poster, role, voiceActor }) =>
  h('div', { className: 'strip' }, image(poster, 'thumb'),
    h('div', {}, h('strong', {}, name), h('small', {}, role || ''), voiceActor && h('small', {}, `Voice: ${voiceActor.name}`)));

const anime = async ([id = ''], signal) => {
  const [info, list] = await Promise.all([
    get(`/anime/${enc(id)}`, signal),
    get(`/anime/${enc(id)}/episodes`, signal).catch((error) => ({ episodes: [], error })),
  ]);
  document.title = info.title;
  const facts = { Format: [info.type, info.duration].filter(Boolean).join(', '), Aired: info.aired, Season: info.premiered, Studios: info.studios?.join(', '), Producers: info.producers?.join(', ') };
  const overview = () => h('div', { className: 'overview' },
    h('div', { className: 'panel' },
      info.genres?.length > 0 && h('div', { className: 'chips' }, info.genres.map((name) => h('a', { className: 'chip', href: toHash('genre', slug(name), 1) }, name))),
      h('dl', {}, Object.entries(facts).filter(([, value]) => value).map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value))))),
    h('div', { className: 'panel' }, h('h2', {}, 'Synopsis'), h('p', {}, info.description || 'No synopsis yet.')));

  // Seasons and characters load when their tab is opened, because seasons can take 10 seconds.
  const tab = slot(signal);
  const VIEW = {
    overview: () => tab.fill(async () => null, overview),
    seasons: () => tab.fill(loadSeasons(id, signal), (data) => { const el = drawSeasons(data); el.classList.add('wide'); return el; }),
    characters: () => tab.fill(() => get(`/anime/${enc(id)}/characters?limit=24`, signal), ({ characters = [] }) =>
      characters.length ? h('div', { className: 'strips wide' }, characters.map(person)) : h('p', {}, 'No characters are listed.')),
  };
  VIEW.overview();

  const similar = slot(signal);
  similar.fill(loadSimilar(id, signal), ({ recommendations }) => row('Recommendations', recommendations) || h('span'));
  return [
    h('div', { className: 'cover-page' },
      image(info.poster, 'backdrop'),
      image(info.poster, 'poster'),
      h('div', {},
        h('h1', {}, info.title),
        info.jname && info.jname !== info.title && h('p', { className: 'other' }, info.jname),
        h('div', { className: 'meta' }, badges(info), info.status && h('span', { className: 'badge' }, info.status)),
        list.episodes[0] && h('a', { className: 'button main', href: toHash('watch', id, list.episodes[0].episodeId) }, icon('play'), 'Play now'))),
    h('div', { className: 'stack' },
      tabs({ overview: 'Overview', seasons: 'Seasons', characters: 'Characters' }, 'overview', (key) => VIEW[key](), 'About this anime'),
      tab.box),
    list.error ? notice(`Episodes did not load: ${list.error.message}`, 'Load again', render) : episodeList(id, list.episodes),
    similar.box,
  ];
};

const watch = async ([animeId = '', episodeId], signal) => {
  if (!episodeId) { // a Play button on a card, which does not know the first episode
    const { episodes: [first] } = await get(`/anime/${enc(animeId)}/episodes`, signal);
    if (!first) throw new Error('No episodes are out yet.');
    if (!signal.aborted) location.replace(toHash('watch', animeId, first.episodeId));
    return [];
  }
  const video = h('video', { controls: true, crossOrigin: 'anonymous', playsInline: true });
  const overlay = h('div', { className: 'overlay' });
  const skip = h('button', { type: 'button', className: 'skip', hidden: true });
  const route = h('div', { className: 'route', ariaLive: 'polite' });
  const servers = h('section', { className: 'panel servers' });
  const heading = h('div', { className: 'head' }, h('h1', {}, 'Loading episode'));
  const about = h('div');
  const episodes = h('div');

  let category = localStorage.getItem('category') === 'dub' ? 'dub' : 'sub';
  let server = null; // null is Auto
  let found = null; // { sub: [...], dub: [...] }
  let playing = null;
  let hls = null;
  let load = new AbortController(); // ends when another stream is chosen

  const stop = () => {
    load.abort();
    hls?.destroy();
    hls = null;
    playing = null;
    skip.hidden = true;
    video.replaceChildren();
    video.removeAttribute('src');
    video.load();
  };
  signal.addEventListener('abort', stop);

  const say = (...content) => {
    overlay.hidden = !content.length;
    overlay.replaceChildren(...content);
  };
  const fail = (message) => {
    stop();
    route.replaceChildren();
    say(notice(message, 'Try again', play));
    drawServers();
  };

  const attach = (url) => {
    if (!window.Hls?.isSupported()) {
      if (!video.canPlayType('application/vnd.apple.mpegurl')) return fail('This browser cannot play the stream, or hls.js did not load.');
      video.src = url;
      video.onerror = () => playing && fail('The stream stopped. Pick another server below.');
    } else {
      let recovered = false;
      hls = new window.Hls({ maxBufferLength: 30 });
      hls.on(window.Hls.Events.ERROR, (_, error) => {
        if (!error.fatal) return;
        if (error.type === window.Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
          recovered = true;
          hls.recoverMediaError();
        } else fail(`The stream stopped (${error.details}). Pick another server below.`);
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    }
    video.play().catch(() => {}); // autoplay can be blocked; the controls still work
  };

  const drawRoute = (data) =>
    route.replaceChildren(
      h('p', {}, data.switched ? 'The server you picked did not answer in time. Playing ' : 'Playing ',
        h('strong', {}, labelServers(found?.[category] || []).find(({ name }) => name === data.server)?.label || 'the best server'), data.quality ? ` in ${data.quality}` : ''),
      h('p', {}, data.tracks.length ? `${data.tracks.length} subtitle ${data.tracks.length === 1 ? 'track' : 'tracks'}, listed in the player menu` : 'No separate subtitles'));

  async function play() {
    stop();
    load = new AbortController();
    const { signal: mine } = load;
    route.replaceChildren();
    say(h('p', {}, server ? 'Opening that server' : 'Comparing servers to find the best stream'));
    drawServers();
    try {
      const data = await get(`/episode/sources?episodeId=${enc(episodeId)}&category=${category}${server ? `&server=${enc(server)}` : ''}`, mine);
      playing = data;
      say();
      drawServers();
      const main = category === 'sub' ? pickTrack(data.tracks) : null; // a dub starts without subtitles
      video.append(...data.tracks.map((track) => h('track', { kind: 'subtitles', src: track.file, label: track.label || 'Subtitles', default: track === main })));
      attach(data.sources[0].embeddedUrl); // `link` needs a Referer header, which a page cannot send
    } catch (error) {
      if (!mine.aborted) fail(error.message);
    }
  }

  const choose = (next) => {
    server = next;
    play();
  };

  function drawServers() {
    const list = found?.[category] || [];
    const option = (label, id) => h('button', { type: 'button', ariaPressed: String(server === id), onclick: () => choose(id) }, label);
    servers.replaceChildren(
      h('div', { className: 'head' },
        h('h2', {}, 'Servers'),
        h('div', { className: 'tabs' }, ['sub', 'dub'].map((name) =>
          h('button', {
            type: 'button',
            ariaPressed: String(category === name),
            onclick: () => {
              category = name;
              localStorage.setItem('category', name);
              choose(null); // server names differ between sub and dub
            },
          }, name === 'sub' ? 'Subbed' : 'Dubbed'))),
        found && h('button', { type: 'button', onclick: loadServers }, 'Check again')),
      h('div', { className: 'provider' }, h('span', {}, 'Hybrid'),
        h('div', {}, option('Auto', null), labelServers(list).map((item) => {
          const button = option(item.label, item.serverId);
          button.toggleAttribute('data-live', item.name === playing?.server);
          return button;
        }))),
      ...(found ? (list.length ? [] : [h('p', {}, `No ${category} server is listed for this episode.`)]) : [h('p', {}, 'Looking for more servers')]));
    if (playing) drawRoute(playing); // the name of the server is known once the list is here
  }

  async function loadServers() {
    found = null;
    drawServers();
    try {
      found = (await get(`/episode/servers?episodeId=${enc(episodeId)}`, signal)).servers;
    } catch (error) {
      if (signal.aborted) return;
      found = { sub: [], dub: [] };
    }
    drawServers();
  }

  let target = null;
  video.addEventListener('timeupdate', () => {
    target = playing && skipAt(video.currentTime, playing);
    skip.hidden = !target;
    if (target) skip.textContent = target.label;
  });
  skip.addEventListener('click', () => { if (target) video.currentTime = target.to; });

  const loadDetails = async () => {
    const [info, list] = await Promise.allSettled([get(`/anime/${enc(animeId)}`, signal), get(`/anime/${enc(animeId)}/episodes`, signal)]);
    if (signal.aborted) return;
    const all = list.value?.episodes || [];
    const index = all.findIndex((item) => item.episodeId === episodeId);
    const step = (item, label) => item && h('a', { className: 'button', href: toHash('watch', animeId, item.episodeId) }, label);
    const number = all[index]?.episode ?? episodeId.split('~').at(-1);
    const title = info.value?.title || animeId;
    document.title = `${title}, episode ${number}`;
    heading.replaceChildren(
      h('h1', {}, all[index]?.title || `Episode ${number}`),
      ...[index > 0 && step(all[index - 1], 'Previous'), index >= 0 && step(all[index + 1], 'Next')].filter(Boolean));
    if (info.value) {
      about.replaceChildren(h('div', { className: 'panel about' },
        image(info.value.poster, 'thumb'),
        h('div', {}, h('a', { href: toHash('anime', animeId) }, title), h('div', { className: 'meta' }, h('span', { className: 'badge' }, `Episode ${number}`), badges(info.value)), h('p', {}, info.value.description || ''))));
    }
    episodes.replaceChildren(list.value ? episodeList(animeId, all, episodeId) : notice(`Episodes did not load: ${list.reason.message}`, 'Load again', loadDetails));
    const chosen = episodes.querySelector('.episodes [aria-current]');
    if (chosen) chosen.closest('ol').scrollTop = chosen.offsetTop - 60;
  };

  // The stream starts without waiting for the server list, which can take 4 seconds.
  play();
  loadServers();
  loadDetails();
  const seasons = slot(signal);
  const similar = slot(signal);
  seasons.fill(loadSeasons(animeId, signal), drawSeasons);
  similar.fill(loadSimilar(animeId, signal), ({ recommendations = [] }) =>
    recommendations.length ? h('div', { className: 'strips' }, recommendations.map((item) => strip(item))) : h('p', {}, 'Nothing similar is listed.'));
  return [h('div', { className: 'theatre' },
    h('div', { className: 'stack' }, h('div', { className: 'screen' }, video, skip, overlay), heading, route, servers, about),
    h('aside', { className: 'stack' }, episodes,
      h('section', {}, h('h2', {}, 'Seasons'), seasons.box),
      h('section', {}, h('h2', {}, 'More like this'), similar.box)))];
};

// ---- router --------------------------------------------------------------------

const VIEWS = { home, browse, genre, search, schedule, anime, watch };
let current = new AbortController();

async function render() {
  current.abort();
  current = new AbortController();
  const { signal } = current;
  const [name = 'home', ...parts] = parseHash(location.hash);
  document.title = 'Shirayuki';
  status.replaceChildren(h('h2', {}, 'API calls for this page'), h('ul'));
  view.replaceChildren(h('p', { className: 'loading' }, 'Loading'));
  scrollTo(0, 0);
  for (const link of document.querySelectorAll('header [data-view]')) {
    const here = link.dataset.view === (name === 'genre' || name === 'search' ? 'browse' : name);
    link.toggleAttribute('data-current', here);
  }
  try {
    if (!Object.hasOwn(VIEWS, name)) throw new Error('There is no page at this address.');
    const content = await VIEWS[name](parts, signal);
    if (!signal.aborted) view.replaceChildren(...content.filter(Boolean));
  } catch (error) {
    if (!signal.aborted) view.replaceChildren(notice(error.message, 'Try again', render));
  }
}

addEventListener('hashchange', render);
render();
