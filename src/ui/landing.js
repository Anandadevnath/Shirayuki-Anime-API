import { API_CATALOG } from './catalog.js';

// API explorer served at "/" (what every provider supports) and "/p/:id" (one provider's endpoints).
// Both are drawn from the catalog, so a new provider needs no change here.

const { providers } = API_CATALOG;

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const countEndpoints = (p) => p.groups.reduce((n, g) => n + g.items.length, 0);
const hostOf = (p) => new URL(p.site).host.replace(/^www\./, '');

// What a provider supports, read from its endpoint paths.
const FEATURES = [
  ['Streams', /\/episode\/sources/],
  ['Schedule', /\/schedule/],
  ['Browse', /\/browse\/(?!top-rated|overrated|underrated|worst-rated|classics)/],
  ['Genres', /\/genre\//],
  ['Rankings', /\/browse\/top-rated/],
  ['Seasons', /\/seasons/],
  ['Similar', /\/recommendations/],
];
const supports = (p, pattern) => p.groups.some((g) => g.items.some(({ path }) => pattern.test(path)));

const SECTIONS = [
  ['With streams', providers.filter((p) => supports(p, FEATURES[0][1]))],
  ['Listings only', providers.filter((p) => !supports(p, FEATURES[0][1]))],
].filter(([, list]) => list.length);

const searchText = (p) => esc(`${p.name} ${p.id} ${hostOf(p)}`.toLowerCase());

export const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600&family=Space+Grotesk:wght@400;500;600&display=swap" />`;

// `scope` is the selector of the element whose rows the box filters.
const filterBox = ({ label, scope }) => `
  <input class="filter" type="search" data-filter="${scope}" placeholder="${esc(label)}"
    aria-label="${esc(label)}" autocomplete="off" spellcheck="false" />`;

const CLIENT_JS = `
  (function () {
    var toastTimer;
    function toast(msg) {
      var t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1600);
    }

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-copy');
      if (!btn) return;
      if (!navigator.clipboard) { toast('Clipboard unavailable'); return; }
      navigator.clipboard.writeText(btn.dataset.url).then(
        function () { toast('Copied ' + btn.dataset.url); },
        function () { toast('Could not copy'); }
      );
    });

    // A box filters the [data-search] rows inside its scope and hides sections left empty.
    document.querySelectorAll('[data-filter]').forEach(function (box) {
      var scope = document.querySelector(box.dataset.filter);
      var rows = scope.querySelectorAll('[data-search]');
      function apply() {
        var term = box.value.trim().toLowerCase();
        rows.forEach(function (row) { row.hidden = row.dataset.search.indexOf(term) === -1; });
        scope.querySelectorAll('[data-section]').forEach(function (section) {
          section.hidden = !section.querySelector('[data-search]:not([hidden])');
        });
        scope.querySelector('.empty').hidden = !!scope.querySelector('[data-search]:not([hidden])');
      }
      box.addEventListener('input', apply);
      // Enter opens the first provider that is left.
      box.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !box.value.trim()) return;
        var link = scope.querySelector('[data-search]:not([hidden]) a[href^="/p/"]');
        if (link) location.href = link.href;
      });
      if (box.value) apply(); // the browser restores the text on Back
    });

    var toggle = document.querySelector('.side-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', open);
      });
      // Keep the current provider in view in a long list.
      var list = document.querySelector('.side-list');
      var current = list.querySelector('[aria-current]');
      list.scrollTop = Math.max(0, current.offsetTop - list.clientHeight / 2);
    }
  })();
`;

export const BASE_CSS = `:root{
  /* Sode no Shirayuki tokens — glacial slate surfaces, one frost accent. */
  --base:oklch(0.07 0.012 250);
  --surface:oklch(0.12 0.013 250);
  --surface-2:oklch(0.16 0.014 250);
  --line:oklch(0.26 0.015 250);
  --snow:oklch(0.97 0.004 240);
  --muted:oklch(0.82 0.014 245);
  --faint:oklch(0.7 0.014 248);
  --frost:oklch(0.82 0.12 215);
  --frost-lift:oklch(0.88 0.11 210);
  --ok:oklch(0.8 0.13 165);

  --font-sans:"Plus Jakarta Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  --font-display:"Manrope","Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;
  --font-accent:"Space Grotesk",ui-monospace,SFMono-Regular,Menlo,monospace;
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;color-scheme:dark}
body{margin:0;color:var(--snow);background:var(--base);font-family:var(--font-sans);
  font-size:15px;line-height:1.6;-webkit-font-smoothing:antialiased;min-height:100vh}
a{color:inherit;text-decoration:none}
:focus-visible{outline:2px solid var(--frost);outline-offset:2px;border-radius:4px}
.wrap{max-width:1240px;margin:0 auto;padding:0 32px}
@media(max-width:560px){.wrap{padding:0 20px}}

/* ── Top bar ───────────────────────────────────────────── */
.top{position:sticky;top:0;z-index:30;border-bottom:1px solid var(--line);background:var(--base)}
.top-in{display:flex;align-items:center;gap:14px;height:60px}
.brand{display:flex;align-items:center;gap:11px;font-family:var(--font-display);
  font-weight:800;font-size:16.5px;letter-spacing:-.012em;line-height:1}
.brand .glyph{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;
  background:var(--frost);color:var(--base);font-size:14.5px;font-weight:800;line-height:1}
.brand .api{color:var(--faint);font-weight:600;font-size:.86em;letter-spacing:.015em}
.top-right{margin-left:auto;display:flex;align-items:center;gap:16px}
.top-link{font-family:var(--font-accent);font-size:13px;color:var(--faint);transition:color .16s}
.top-link:hover{color:var(--frost)}`;

const EXPLORER_CSS = `
[hidden]{display:none!important}
h1,h2,h3,p{margin:0}
h1,h2{font-family:var(--font-display);letter-spacing:-.02em;line-height:1.15}
h1{font-size:2.1rem;font-weight:800}
code{font-family:var(--font-accent)}
.filter{width:100%;padding:9px 13px;border-radius:8px;border:1px solid var(--line);
  background:var(--surface);color:var(--snow);font:14px/1.4 var(--font-sans)}
.filter::placeholder{color:var(--faint)}
.filter:focus{outline:2px solid var(--frost);outline-offset:-1px}
.empty{padding:20px 12px;color:var(--faint);font-size:14px}
.dot{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--accent)}

/* ── Hub: what each provider supports ──────────────────── */
.hero{padding-top:56px;padding-bottom:36px}
.hero p{margin-top:14px;max-width:62ch;color:var(--muted)}
.hub-bar{max-width:340px;margin-bottom:18px}
.matrix{width:100%;border-collapse:separate;border-spacing:0}
.matrix th,.matrix td{padding:0 12px;height:52px;border-bottom:1px solid var(--line);text-align:center}
.matrix thead th{position:sticky;top:61px;z-index:2;height:42px;background:var(--base);
  font-weight:500;font-size:13px;color:var(--muted)}
.matrix th:first-child{text-align:left;padding-left:12px}
.matrix .sect th{height:58px;padding-bottom:8px;vertical-align:bottom;
  font-family:var(--font-display);font-size:1rem;font-weight:700}
.matrix .sect span{margin-left:8px;color:var(--faint);font:400 13px var(--font-accent)}
.matrix .num{font-family:var(--font-accent);font-size:14px;color:var(--muted)}
.prov{position:relative}
.prov:hover th,.prov:hover td{background:var(--surface)}
.prov a{display:flex;align-items:center;gap:12px;font-weight:600}
/* The whole row opens the provider. */
.prov a::after{content:"";position:absolute;inset:0}
.prov a small{color:var(--faint);font:400 13px var(--font-accent)}
.yes{color:var(--frost);vertical-align:middle}
.no{color:oklch(0.5 0.014 250)}
.part{color:var(--muted);font-size:13px;white-space:nowrap}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:860px){
  .hero{padding-top:36px;padding-bottom:26px}
  .hub-bar{max-width:none}
  .matrix-box{overflow-x:auto;margin:0 -20px}
  .matrix{min-width:760px}
  .matrix thead th{position:static;top:auto}
  .matrix th:first-child{position:sticky;left:0;z-index:1;background:var(--base);padding-left:20px}
  .prov a{align-items:baseline}
  .prov a small{display:none}
}

/* ── Provider page: sidebar and endpoints ──────────────── */
.shell{display:grid;grid-template-columns:236px minmax(0,1fr);gap:0 48px;align-items:start}
.side{position:sticky;top:61px;height:calc(100vh - 61px);height:calc(100dvh - 61px);
  display:flex;flex-direction:column;padding-top:24px;border-right:1px solid var(--line)}
.side-toggle{display:none}
.side-panel{display:flex;flex-direction:column;min-height:0;flex:1}
.side-panel .filter{width:auto;margin:0 20px 6px 0}
.side-list{position:relative;overflow-y:auto;flex:1;padding:0 20px 28px 0;
  scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.side-list h2{padding:18px 10px 6px;font:500 13px/1.4 var(--font-sans);letter-spacing:0;color:var(--faint)}
.side-list ul{list-style:none;margin:0;padding:0}
.side-list a{display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:7px;
  color:var(--muted);font-size:14px;font-weight:500}
.side-list a:hover{background:var(--surface);color:var(--snow)}
.side-list a[aria-current]{background:var(--surface-2);color:var(--snow);font-weight:600}

.page{padding:32px 0 72px;min-width:0}
.phead{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:20px 32px}
.phead p{margin-top:8px;color:var(--muted);font-size:14px}
.phead p a{color:var(--frost);border-bottom:1px solid transparent}
.phead p a:hover{border-color:currentColor}
.phead .filter{flex:0 1 280px}
.group{margin-top:36px}
.group h2{font-size:1.0625rem;font-weight:700;padding-bottom:10px;border-bottom:1px solid var(--line)}
.ep{display:grid;grid-template-columns:138px minmax(0,1fr) auto;gap:4px 20px;align-items:center;
  padding:11px 0;border-bottom:1px solid var(--line)}
.ep h3{font-size:14px;font-weight:600;line-height:1.4}
.ep code{display:block;font-size:13px;line-height:1.5;overflow-wrap:anywhere;color:var(--snow)}
.ep code span{color:var(--faint)}
.ep p{color:var(--faint);font-size:13px;line-height:1.5}
.acts{display:flex;gap:6px}
.btn{font:600 13px/1 var(--font-sans);padding:8px 12px;border-radius:7px;cursor:pointer;
  border:1px solid var(--line);background:transparent;color:var(--muted)}
.btn:hover{color:var(--snow);border-color:var(--faint)}
.btn-try{color:var(--frost)}
.btn-try:hover{background:var(--frost);border-color:var(--frost);color:var(--base)}

@media(max-width:860px){
  .shell{display:block}
  .side{position:static;height:auto;border:0;padding-top:16px}
  .side-toggle{display:flex;align-items:center;gap:10px;width:100%;padding:11px 14px;cursor:pointer;
    border:1px solid var(--line);border-radius:8px;background:var(--surface);
    color:var(--snow);font:600 14px/1.4 var(--font-sans)}
  .side-toggle svg{margin-left:auto;transition:transform .16s}
  .side-toggle[aria-expanded=true] svg{transform:rotate(180deg)}
  .side-toggle[aria-expanded=false] + .side-panel{display:none}
  .side-panel{padding-top:10px}
  .side-panel .filter{margin-right:0}
  .side-list{flex:none;max-height:55vh;padding-right:0}
  .page{padding-top:26px}
  .phead .filter{flex:1 1 100%}
}
@media(max-width:620px){
  .ep{grid-template-columns:minmax(0,1fr) auto}
  .ep-text{grid-column:1/-1;grid-row:2}
}

/* ── Toast and footer ──────────────────────────────────── */
#toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,14px);max-width:calc(100vw - 32px);
  background:var(--surface-2);border:1px solid var(--line);padding:11px 17px;border-radius:10px;
  font-size:13px;overflow-wrap:anywhere;z-index:50;
  opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease}
#toast.show{opacity:1;transform:translate(-50%,0)}
.foot{padding-top:28px;padding-bottom:56px;color:var(--faint);font-size:13px}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}`;

const renderPage = ({ title, description, body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
${FONTS}
<style>${BASE_CSS}${EXPLORER_CSS}</style>
</head>
<body>
  <div class="top">
    <div class="wrap top-in">
      <a class="brand" href="/"><span class="glyph" aria-hidden="true">桜</span>Shirayuki<span class="api">API</span></a>
      <div class="top-right"><a class="top-link" href="/endpoints.json">endpoints.json</a></div>
    </div>
  </div>
  ${body}
  <div id="toast" role="status" aria-live="polite"></div>
  <script>${CLIENT_JS}</script>
</body>
</html>`;

const CHECK = `<svg class="yes" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
  stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

const renderRow = (p) => `
  <tr class="prov" data-search="${searchText(p)}">
    <th scope="row"><a href="/p/${esc(p.id)}" style="--accent:${esc(p.accent)}"><span class="dot"></span>${esc(p.name)} <small>${esc(hostOf(p))}</small></a></th>
    ${FEATURES.map(([, pattern]) =>
      supports(p, pattern)
        ? p.embedOnly && pattern === FEATURES[0][1]
          ? '<td class="part">Embed only</td>'
          : `<td>${CHECK}<span class="sr">Yes</span></td>`
        : '<td><span class="no" aria-hidden="true">–</span><span class="sr">No</span></td>',
    ).join('')}
    <td class="num">${countEndpoints(p)}</td>
  </tr>`;

export const renderLandingPage = () =>
  renderPage({
    title: API_CATALOG.name,
    description: API_CATALOG.tagline,
    body: `
  <header class="wrap hero">
    <h1>One response shape for ${providers.length} anime sites</h1>
    <p>Every endpoint is a <code>GET</code> under <code>/api/v2/&lt;provider&gt;</code> and returns
      <code>{ success, data, extractionTimeSec }</code>. Pick a provider to see and try its endpoints.</p>
  </header>
  <main class="wrap" id="providers">
    <div class="hub-bar">${filterBox({ label: 'Find a provider', scope: '#providers' })}</div>
    <div class="matrix-box">
      <table class="matrix">
        <thead><tr><th scope="col">Provider</th>${FEATURES.map(([name]) => `<th scope="col">${name}</th>`).join('')}<th scope="col">Endpoints</th></tr></thead>
        ${SECTIONS.map(
          ([title, list]) => `<tbody data-section>
          <tr class="sect"><th scope="rowgroup" colspan="${FEATURES.length + 2}">${title}<span>${list.length}</span></th></tr>
          ${list.map(renderRow).join('')}
        </tbody>`,
        ).join('')}
      </table>
    </div>
    <p class="empty" hidden>No provider has that name.</p>
  </main>
  <footer class="wrap foot">Similar lists recommended titles for an anime.</footer>`,
  });

const renderSidebar = (current) => `
  <nav class="side" aria-label="Providers">
    <button class="side-toggle" type="button" aria-expanded="false" style="--accent:${esc(current.accent)}">
      <span class="dot"></span>${esc(current.name)}
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div class="side-panel" id="side">
      ${filterBox({ label: 'Find a provider', scope: '#side' })}
      <div class="side-list">
        ${SECTIONS.map(
          ([title, list]) => `<section data-section>
          <h2>${title}</h2>
          <ul>${list
            .map(
              (p) => `<li data-search="${searchText(p)}">
              <a href="/p/${esc(p.id)}" style="--accent:${esc(p.accent)}"${p === current ? ' aria-current="page"' : ''}><span class="dot"></span>${esc(p.name)}</a></li>`,
            )
            .join('')}</ul>
        </section>`,
        ).join('')}
        <p class="empty" hidden>No provider has that name.</p>
      </div>
    </div>
  </nav>`;

const renderEndpoint = (item, base, origin) => `
  <article class="ep" data-search="${esc(`${item.label} ${item.path} ${item.desc}`.toLowerCase())}">
    <h3>${esc(item.label)}</h3>
    <div class="ep-text">
      <code><span>${esc(base)}</span>${esc(item.path.slice(base.length))}</code>
      <p>${esc(item.desc)}</p>
    </div>
    <div class="acts">
      <a class="btn btn-try" href="${esc(item.path)}" target="_blank" rel="noopener" aria-label="Try ${esc(item.label)}">Try</a>
      <button class="btn btn-copy" data-url="${esc(origin + item.path)}" type="button" aria-label="Copy the ${esc(item.label)} URL">Copy</button>
    </div>
  </article>`;

export const renderProviderPage = (providerId, origin = '') => {
  const p = providers.find((pr) => pr.id === providerId);
  if (!p) return null;
  const base = `/api/v2/${p.id}`;
  return renderPage({
    title: `${p.name} · ${API_CATALOG.name}`,
    description: `${p.name} endpoints — ${p.source}.`,
    body: `
  <div class="wrap shell">
    ${renderSidebar(p)}
    <main class="page" id="endpoints">
      <header class="phead">
        <div>
          <h1>${esc(p.name)}</h1>
          <p>${countEndpoints(p)} endpoints from <a href="${esc(p.site)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(p))}</a></p>
        </div>
        ${filterBox({ label: `Filter ${p.name} endpoints`, scope: '#endpoints' })}
      </header>
      ${p.groups
        .map(
          (g) => `<section class="group" data-section>
        <h2>${esc(g.title)}</h2>
        ${g.items.map((item) => renderEndpoint(item, base, origin)).join('')}
      </section>`,
        )
        .join('')}
      <p class="empty" hidden>No endpoint matches that text.</p>
    </main>
  </div>`,
  });
};
