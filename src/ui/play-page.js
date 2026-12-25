import { Hono } from 'hono';
import { BASE_CSS, FONTS } from './landing.js';

const PLAYER_CSS = `
[hidden]{display:none!important}
.tester{max-width:1320px;margin:0 auto;padding:24px 32px 56px;display:grid;
  grid-template-columns:minmax(0,1fr) 320px;gap:24px 32px;align-items:start}
.screen{position:relative;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden}
.screen video{width:100%;height:100%;display:block}
.verdict{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;
  align-items:flex-start;gap:14px;padding:8%;background:oklch(0.07 0.012 250 / 0.94);overflow:auto}
.verdict h2{font-family:var(--font-display);font-size:1.4rem;line-height:1.2;margin:0}
.verdict p{margin:0;color:var(--muted);max-width:60ch;overflow-wrap:anywhere}
.skip{position:absolute;right:20px;bottom:76px}

.stages{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.stages li{--tone:var(--line);border-top:4px solid var(--tone);padding:9px 2px 0;min-width:0;
  display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 8px;color:var(--faint);font-size:14px}
.stages li[data-state=active]{--tone:var(--frost);color:var(--snow)}
.stages li[data-state=ok]{--tone:var(--ok);color:var(--snow)}
.stages li[data-state=failed]{--tone:var(--bad);color:var(--bad)}
.stages span{font-variant-numeric:tabular-nums}

.now{margin:22px 0 0}
.now h1{font-family:var(--font-display);font-size:1.5rem;line-height:1.2;letter-spacing:-.02em;margin:0;overflow-wrap:anywhere}
.now p{margin:4px 0 0;color:var(--muted)}
.facts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;align-items:center}

.panel{display:grid;gap:20px}
.field{display:grid;gap:7px;border:0;margin:0;padding:0;min-width:0}
.field label,.field legend{font-size:13.5px;color:var(--muted);padding:0}
.field legend{margin-bottom:7px}
.line{display:flex;flex-wrap:wrap;gap:6px}
.ctl{font:500 14px/1.3 var(--font-sans);color:var(--snow);background:var(--surface-2);
  border:1px solid var(--line);border-radius:8px;padding:9px 12px;min-width:0;cursor:pointer}
input.ctl{cursor:text;width:100%}
.line input.ctl{flex:1;width:60px}
.ctl:hover:not(:disabled){border-color:var(--faint)}
.ctl:disabled{opacity:.45;cursor:default}
.ctl[aria-pressed=true]{border-color:var(--frost);color:var(--frost)}
.ctl.main{background:var(--frost);border-color:var(--frost);color:var(--base);font-weight:600}
.ctl.main:hover{background:var(--frost-lift)}
.note{margin:0;font-size:13.5px;color:var(--faint)}
.logbox{grid-column:1/-1;min-width:0}
.logbox h2{font-family:var(--font-display);font-size:1.0625rem;margin:0 0 8px}
#log{margin:0;padding:14px 16px;height:240px;overflow:auto;background:var(--surface);border:1px solid var(--line);
  border-radius:8px;font:12.5px/1.65 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);
  white-space:pre-wrap;overflow-wrap:anywhere}
#log .bad{color:var(--bad)}
:root{--bad:oklch(0.76 0.15 25);color-scheme:dark}
@media(max-width:900px){.tester{grid-template-columns:minmax(0,1fr);padding:16px 20px 40px}}
@media(max-width:560px){.stages{grid-template-columns:repeat(2,1fr);gap:12px 6px}.verdict{padding:16px;gap:8px}
  .verdict h2{font-size:1.1rem}.verdict p{font-size:13px}}
`;

// Runs in the browser. String.raw keeps regex and newline escapes as written;
// do not use backticks or template placeholders inside.
const PLAYER_JS = String.raw`
const $ = (id) => document.getElementById(id);
const video = $('v');
const base = document.body.dataset.base;
const STAGES = ['sources', 'playlist', 'segment', 'playing'];
const FAILED = {
  sources: 'No stream from the provider',
  playlist: 'The playlist did not load',
  segment: 'The video segments did not load',
  playing: 'The browser could not play this stream',
};
let run = 0, hls = null, stage = null, stageStart = 0, skips = [], cat = document.body.dataset.cat;
let servers = null, serversKey = '', anime = null, animeKey = '';

const log = (msg, bad) => {
  const line = document.createElement('div');
  if (bad) line.className = 'bad';
  line.textContent = msg;
  $('log').append(line);
  $('log').scrollTop = $('log').scrollHeight;
};
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const button = (text, onclick) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ctl'; b.textContent = text; b.onclick = onclick;
  return b;
};
const mark = (name, state, note) => {
  const li = $('stage-' + name);
  li.dataset.state = state;
  li.querySelector('span').textContent = note || '';
};
const enter = (name) => { stage = name; stageStart = performance.now(); mark(name, 'active', 'waiting'); };
// Finish a stage and start the next one. Ignored unless that stage is the current one.
const pass = (name) => {
  if (stage !== name) return;
  const ms = Math.round(performance.now() - stageStart);
  mark(name, 'ok', ms + ' ms');
  log(name + ' ok in ' + ms + ' ms');
  const next = STAGES[STAGES.indexOf(name) + 1];
  if (next) enter(next); else stage = null;
};
const showVerdict = (title, text, embed) => {
  $('verdict-title').textContent = title;
  $('verdict-text').textContent = text;
  $('embed').hidden = !/^https?:/.test(embed || '');
  if (!$('embed').hidden) $('embed').href = embed;
  $('verdict').hidden = false;
};
const fail = (message, embed) => {
  // A stream that already played can still die later, so fall back to the last stage.
  const at = stage || 'playing';
  mark(at, 'failed', 'failed');
  log(at + ' failed: ' + message, true);
  const first = message.split('\n')[0];
  showVerdict(FAILED[at], first.length > 220 ? first.slice(0, 220) + '…' : first, embed);
  stage = null;
  if (hls) { hls.destroy(); hls = null; }
};
const getJson = async (url) => {
  const r = await fetch(url);
  const j = await r.json().catch(() => { throw new Error('HTTP ' + r.status + ', response is not JSON'); });
  if (!j.success) throw new Error(j.error || j.message || 'HTTP ' + r.status);
  return j.data;
};

const serverName = (s) => s.name || s.id;
const serverList = () => (servers && servers[cat]) || [];
const hasServer = () => serverList().some((s) => serverName(s).toLowerCase() === $('server').value.trim().toLowerCase());
const pressCategory = () => document.querySelectorAll('[data-cat]').forEach((b) => {
  if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.cat === cat);
});
const renderServers = (note) => {
  $('servers').replaceChildren(...serverList().map((s) => {
    const name = serverName(s);
    const b = button(name, () => { $('server').value = name; play(); });
    b.setAttribute('aria-pressed', name.toLowerCase() === $('server').value.trim().toLowerCase());
    if (s.tip) b.title = s.tip;
    return b;
  }));
  $('servers-note').textContent = note || (servers && !serverList().length ? 'No ' + cat + ' servers for this episode.' : '');
};
const loadServers = async (id, ep) => {
  const key = id + '|' + ep;
  if (key === serversKey) return renderServers();
  serversKey = key; servers = null;
  renderServers('Loading servers…');
  try {
    const data = await getJson(base + '/episode/servers?animeEpisodeId=' + encodeURIComponent(id) + '&ep=' + encodeURIComponent(ep));
    if (key !== serversKey) return;
    servers = data.servers || {};
    renderServers();
  } catch (e) {
    if (key !== serversKey) return;
    serversKey = '';
    renderServers('Server list failed to load. Type a name to test it.');
    log('server list failed: ' + e.message, true);
  }
};

const renderAnime = () => {
  const ep = Number($('ep').value);
  const total = anime && (anime.totalEpisodes || (anime.pagination && anime.pagination.total));
  const found = anime && (anime.episodes || []).find((e) => Number(e.episode ?? e.number) === ep);
  $('title').textContent = (anime && anime.title) || $('anime').value.trim();
  $('episode-title').textContent = (found && found.title) || 'Episode ' + ep;
  $('total').textContent = total ? '(' + total + ' total)' : '';
  $('prev').disabled = ep <= 1;
  $('next').disabled = !!total && ep >= total;
};
const loadAnime = async (id) => {
  if (id !== animeKey) {
    animeKey = id; anime = null;
    getJson(base + '/anime/' + encodeURIComponent(id) + '/episodes').then((data) => {
      if (id === animeKey) { anime = data; renderAnime(); }
    }).catch((e) => {
      if (id === animeKey) animeKey = '';
      log('episode list failed: ' + e.message, true);
    });
  }
  renderAnime();
};

const reset = () => {
  if (hls) { hls.destroy(); hls = null; }
  video.querySelectorAll('track').forEach((t) => t.remove());
  video.removeAttribute('src');
  video.load();
  skips = [];
  STAGES.forEach((s) => mark(s, 'idle'));
  $('verdict').hidden = true;
  $('skip').hidden = true;
  $('quality-field').hidden = true;
  $('times').replaceChildren();
  $('playlist-link').hidden = true;
  $('subs-note').textContent = '';
  $('log').replaceChildren();
};
const addTracks = (all) => {
  const captions = all.filter((t) => t.file && t.kind !== 'thumbnails');
  const vtts = captions.filter((t) => /\.vtt(\?|$)/.test(t.file));
  const other = captions.length - vtts.length;
  let bad = 0;
  const note = () => {
    $('subs-note').textContent = 'Subtitles: ' + (vtts.length ? vtts.length + ' found' : 'none playable')
      + (bad ? ', ' + bad + ' failed to load' : '') + '.'
      + (other ? ' ' + other + ' more in ASS or SRT, which this player cannot show.' : '');
  };
  note();
  vtts.forEach((t, i) => {
    const el = document.createElement('track');
    el.kind = 'captions'; el.label = t.label || 'Subtitles'; el.default = i === 0;
    // Cache-buster: a copy cached without CORS headers would be rejected.
    el.src = t.file + (t.file.includes('?') ? '&' : '?') + '_=' + Date.now();
    el.onerror = () => { if (!el.isConnected) return; bad++; note(); log('subtitle failed to load: ' + el.label, true); };
    video.append(el);
    if (i === 0) el.track.mode = 'showing';
  });
};
const addTimes = (data) => {
  skips = ['intro', 'outro'].filter((k) => data[k] && data[k].end > data[k].start).map((k) => ({ name: k, ...data[k] }));
  $('times').replaceChildren(...skips.map((s) =>
    button('Go to ' + s.name + ', ' + clock(s.start) + ' to ' + clock(s.end), () => { video.currentTime = s.start; })));
};
const addQuality = () => {
  if (hls.levels.length < 2) return;
  const options = hls.levels.map((l, i) => new Option(l.height ? l.height + 'p' : Math.round(l.bitrate / 1000) + ' kbps', i));
  $('quality').replaceChildren(new Option('Auto', -1), ...options);
  $('quality-field').hidden = false;
};

async function play() {
  const id = $('anime').value.trim(), ep = $('ep').value, server = $('server').value.trim();
  const mine = ++run;
  const q = '&ep=' + encodeURIComponent(ep) + '&server=' + encodeURIComponent(server) + '&category=' + cat;
  const api = base + '/episode/sources?animeEpisodeId=' + encodeURIComponent(id) + q;
  reset();
  history.replaceState(null, '', '?animeId=' + encodeURIComponent(id) + q);
  $('json-link').href = api;
  pressCategory();
  loadServers(id, ep);
  loadAnime(id);
  enter('sources');
  log('GET ' + api);
  try {
    const data = await getJson(api);
    if (mine !== run) return;
    const src = (data.sources || [])[0];
    const embed = data.embed || (src && (src.embedUrl || src.embeddedUrl || src.url));
    if (!src || data.streamResolved === false || src.browserOnly || data.browserOnly) {
      return fail(data.reason || data.note || 'The provider returned no direct stream for this server.', embed);
    }
    // proxyM3u8 is this page's own URL for some providers, so only use it when it is a proxy link.
    const proxy = src.embeddedUrl
      || (src.proxyM3u8 && src.proxyM3u8.includes('/proxy?') ? src.proxyM3u8 : null)
      || base + '/proxy?url=' + encodeURIComponent(src.url) + '&ref=' + encodeURIComponent(src.referer || '');
    pass('sources');
    $('playlist-link').href = proxy;
    $('playlist-link').hidden = false;
    log('playlist ' + proxy);
    video.crossOrigin = 'anonymous';
    addTracks(data.tracks || []);
    addTimes(data);
    if (window.Hls && Hls.isSupported()) startHls(proxy);
    else if (video.canPlayType('application/vnd.apple.mpegurl')) { log('using native HLS'); video.src = proxy; video.play().catch(() => {}); }
    else fail(window.Hls ? 'This browser has no HLS support.' : 'hls.js did not load from the CDN. Check your connection.');
  } catch (e) {
    if (mine === run) fail(e.message);
  }
}

function startHls(url) {
  // Cap the forward buffer so hls.js does not fetch the whole VOD and trip bufferFullError.
  const h = hls = new Hls({ maxBufferLength: 30, maxMaxBufferLength: 60, backBufferLength: 30 });
  let recovered = false;
  h.on(Hls.Events.MANIFEST_PARSED, () => {
    pass('playlist');
    addQuality();
    log(h.levels.length + ' quality level(s), ' + h.audioTracks.length + ' separate audio track(s)');
    video.play().catch((e) => { if (e.name === 'NotAllowedError') log('autoplay blocked, press play', true); });
  });
  h.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
    // A separate audio rendition only plays once a track is selected.
    if (h.audioTracks.length && h.audioTrack < 0) h.audioTrack = Math.max(0, h.audioTracks.findIndex((t) => t.default));
  });
  h.on(Hls.Events.FRAG_LOADED, () => pass('segment'));
  h.on(Hls.Events.ERROR, (_, d) => {
    const code = d.response && d.response.code;
    const text = d.details + (code ? ' (HTTP ' + code + ')' : '');
    if (!d.fatal) return log('warning: ' + text);
    if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
      recovered = true;
      log('media error, trying to recover: ' + text, true);
      return h.recoverMediaError();
    }
    fail(text);
  });
  h.loadSource(url);
  h.attachMedia(video);
}

// Native HLS has no per-segment events, so these also complete the earlier stages there.
video.addEventListener('loadedmetadata', () => { if (!hls) pass('playlist'); });
video.addEventListener('playing', () => { if (!hls) pass('segment'); pass('playing'); });
video.addEventListener('error', () => { if (!hls && stage && video.getAttribute('src')) fail(video.error.message || 'Media error ' + video.error.code); });
video.addEventListener('resize', () => { if (video.videoWidth) log('picture ' + video.videoWidth + 'x' + video.videoHeight); });
video.addEventListener('timeupdate', () => {
  const s = skips.find((x) => video.currentTime >= x.start && video.currentTime < x.end - 1);
  $('skip').hidden = !s;
  if (s) { $('skip').textContent = 'Skip ' + s.name; $('skip').onclick = () => { video.currentTime = s.end; }; }
});

const step = (by) => { $('ep').value = Math.max(1, Number($('ep').value) + by); play(); };
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('retry').onclick = play;
$('quality').onchange = (e) => { if (hls) hls.currentLevel = Number(e.target.value); };
$('form').onsubmit = (e) => { e.preventDefault(); play(); };
document.querySelectorAll('button[data-cat]').forEach((b) => {
  b.onclick = () => {
    cat = b.dataset.cat;
    // Some servers are sub only; move to one that exists.
    if (serverList().length && !hasServer()) $('server').value = serverName(serverList()[0]);
    play();
  };
});
play();
`;

const PLAY_PAGE = ({ base, provider, animeEpisodeId, ep, server, category }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${provider} stream test | Shirayuki</title>
${FONTS}
<style>${BASE_CSS}${PLAYER_CSS}</style>
</head>
<body data-base="${base}" data-cat="${category}">
<header class="top"><div class="wrap top-in" style="max-width:1320px">
  <a class="brand" href="/"><span class="glyph">S</span>Shirayuki</a>
  <div class="top-right"><a class="top-link" href="/p/${provider}">${provider} endpoints</a></div>
</div></header>
<main class="tester">
  <section aria-label="Player">
    <div class="screen">
      <video id="v" controls autoplay muted playsinline></video>
      <button id="skip" class="ctl main skip" type="button" hidden>Skip</button>
      <div id="verdict" class="verdict" role="alert" hidden>
        <h2 id="verdict-title"></h2>
        <p id="verdict-text"></p>
        <div class="line">
          <button id="retry" class="ctl main" type="button">Try again</button>
          <a id="embed" class="ctl" target="_blank" rel="noopener noreferrer" hidden>Open provider embed</a>
        </div>
      </div>
    </div>
    <ol class="stages" aria-label="Stream progress">
      <li id="stage-sources">Sources <span></span></li>
      <li id="stage-playlist">Playlist <span></span></li>
      <li id="stage-segment">First segment <span></span></li>
      <li id="stage-playing">Playing <span></span></li>
    </ol>
    <div class="now">
      <h1 id="title">${animeEpisodeId}</h1>
      <p id="episode-title"></p>
      <div class="facts" id="times"></div>
    </div>
  </section>

  <form id="form" class="panel">
    <div class="field">
      <label for="anime">Anime ID</label>
      <input id="anime" class="ctl" value="${animeEpisodeId}" required spellcheck="false" autocomplete="off" />
    </div>
    <div class="field">
      <label for="ep">Episode <span id="total"></span></label>
      <div class="line">
        <button id="prev" class="ctl" type="button">Previous</button>
        <input id="ep" class="ctl" type="number" min="1" value="${ep}" required />
        <button id="next" class="ctl" type="button">Next</button>
      </div>
    </div>
    <fieldset class="field">
      <legend>Audio</legend>
      <div class="line">
        <button class="ctl" type="button" data-cat="sub">Sub</button>
        <button class="ctl" type="button" data-cat="dub">Dub</button>
      </div>
    </fieldset>
    <div class="field">
      <label for="server">Server</label>
      <input id="server" class="ctl" value="${server}" required spellcheck="false" autocomplete="off" />
      <div id="servers" class="line"></div>
      <p id="servers-note" class="note"></p>
    </div>
    <button class="ctl main" type="submit">Test stream</button>
    <div id="quality-field" class="field" hidden>
      <label for="quality">Quality</label>
      <select id="quality" class="ctl"></select>
    </div>
    <p id="subs-note" class="note"></p>
    <div class="line">
      <a id="json-link" class="ctl" target="_blank" rel="noopener">Sources JSON</a>
      <a id="playlist-link" class="ctl" target="_blank" rel="noopener" hidden>Playlist</a>
    </div>
  </form>

  <section class="logbox">
    <h2>Log</h2>
    <div id="log" tabindex="0" role="log" aria-label="Stream log"></div>
  </section>
</main>
<script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script>
<script>${PLAYER_JS}</script>
</body>
</html>`;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const createPlayPage = (apiPath) => {
  const router = new Hono();
  const base = apiPath.replace(/\/episode\/sources\/*$/, '');
  const provider = base.split('/').pop();
  router.get('/', (c) => {
    // Every query value is reflected into HTML attributes, so escape it (reflected XSS).
    const animeEpisodeId = escapeHtml(c.req.query('animeEpisodeId') || c.req.query('animeId') || 'naruto-eybxz');
    const ep = escapeHtml(c.req.query('ep') || '1');
    const server = escapeHtml(c.req.query('server') || (provider === 'hybrid' ? 'Auto' : 'hd-1'));
    const category = c.req.query('category') === 'dub' ? 'dub' : 'sub';
    c.header('Cache-Control', 'no-store');
    return c.html(PLAY_PAGE({ base, provider, animeEpisodeId, ep, server, category }));
  });
  return router;
};
