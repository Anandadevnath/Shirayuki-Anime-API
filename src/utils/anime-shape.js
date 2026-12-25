import { load } from './scrapper-deps.js';

// Helpers that turn AniList-style data (animex, reanime, anv) into hianime's response shapes.

const DAY_MS = 86_400_000;
const STATUS_LABELS = {
  FINISHED: 'Finished Airing',
  RELEASING: 'Currently Airing',
  NOT_YET_RELEASED: 'Not yet aired',
};

export const badRequest = (message) => Object.assign(new Error(message), { status: 400 });
export const notFound = (message) => Object.assign(new Error(message), { status: 404 });

export const toPage = (page) => Math.max(1, parseInt(page, 10) || 1);

export const toCard = ({ id, title, jname, poster, type, episodes }) => ({
  id,
  title,
  jname,
  poster,
  type,
  episodes: { sub: episodes?.sub ?? null, dub: episodes?.dub ?? null },
});

export const toTrending = (items) =>
  items.map(({ id, title, jname, poster }, i) => ({ rank: i + 1, id, title, jname, poster }));

export const toSpotlight = (item) => ({
  ...toCard(item),
  poster: null,
  banner: item.banner,
  description: plainText(item.description),
});

export const plainText = (html) => (html ? load(`<p>${html}</p>`).text().replace(/\s*\n\s*/g, '\n').trim() : null);

export const statusLabel = (status) =>
  STATUS_LABELS[String(status || '').toUpperCase().replace(/\s+/g, '_')] ?? status ?? null;

export const premieredLabel = (season, year) =>
  season && year ? `${season[0].toUpperCase()}${season.slice(1).toLowerCase()} ${year}` : null;

// `date` is { year, month, day }; upstreams use null or 0 for an unknown part.
const dateLabel = ({ year, month, day }) => {
  if (!month) return String(year);
  const name = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  return day ? `${name} ${day}, ${year}` : `${name} ${year}`;
};

// "Oct 3, 2002 to Feb 8, 2007", or "Oct 20, 1999 to ?" while the show still airs. A finished show
// whose end is unknown gets its start only.
export const airedLabel = (start, end, finished = false) => {
  if (!start?.year) return null;
  if (finished && !end?.year) return dateLabel(start);
  return `${dateLabel(start)} to ${end?.year ? dateLabel(end) : '?'}`;
};

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const weekdayOf = (ms) => new Date(ms).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

const startOfToday = () => Math.floor(Date.now() / DAY_MS) * DAY_MS;

const premiereOf = (date) => {
  if (!date?.year || !date.month || !date.day) return { premiereDate: null, weekday: null };
  const ms = Date.UTC(date.year, date.month - 1, date.day);
  return { premiereDate: isoDay(ms), weekday: weekdayOf(ms) };
};

// The next 7 days (UTC), Monday first, from slots { id, title, poster, type, airsAt (ms), episode }.
export const buildWeek = (slots) => {
  const today = startOfToday();
  const days = new Map();
  const seen = new Set();
  for (const slot of [...slots].sort((a, b) => a.airsAt - b.airsAt)) {
    const { id, title, poster, type, airsAt, episode } = slot;
    const date = isoDay(airsAt);
    if (!id || airsAt < today || airsAt >= today + 7 * DAY_MS) continue;
    // One row per title and day, and one per episode (raw and subbed releases are listed apart).
    if (seen.has(`${date}:${id}`) || (episode && seen.has(`ep${episode}:${id}`))) continue;
    seen.add(`${date}:${id}`).add(`ep${episode}:${id}`);
    const day = weekdayOf(airsAt);
    if (!days.has(day)) days.set(day, { order: (new Date(airsAt).getUTCDay() + 6) % 7, items: [] });
    days.get(day).items.push({
      id,
      title,
      poster,
      type,
      airTime: new Date(airsAt).toISOString().slice(11, 16),
      episodeNumber: episode ? `Episode ${episode}` : null,
      premiereDate: date,
      weekday: day,
    });
  }
  // A week is never empty, so this is a bad answer that must not be cached.
  if (!days.size) throw new Error('upstream returned an empty schedule');
  return [...days].sort(([, a], [, b]) => a.order - b.order).map(([day, { items }]) => ({ day, items }));
};

// Rows of the schedule's airing/upcoming lists; `startDate` is optional.
export const toScheduleRow = ({ id, title, poster, type, startDate }) => ({
  id,
  title,
  poster,
  type,
  ...premiereOf(startDate),
});

const slugOf = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// "slice-of-life" -> "Slice of Life"; upstreams only match the exact name.
export const genreName = (genre, names) => {
  const slug = slugOf(genre);
  if (!slug) throw badRequest('genre path parameter is required');
  const name = names.find((n) => slugOf(n) === slug);
  if (!name) throw notFound(`Unknown genre "${genre}"`);
  return name;
};

export const toArtists = (studios, producers = []) => ({
  artists: [
    ...studios.map((name) => ({ name, kind: 'studio' })),
    ...producers.map((name) => ({ name, kind: 'producer' })),
  ],
  company: studios.length ? { name: studios[0], kind: 'studio' } : null,
});

const seasonNumber = (title) =>
  Number(title?.match(/\bseason\s*(\d+)/i)?.[1] ?? title?.match(/\b(\d+)(?:st|nd|rd|th)\s+season\b/i)?.[1]) || null;

// Franchise entries { ...card fields, date } (date is a sortable number, null when unknown), oldest first.
export const toSeasons = (entries, currentId) =>
  [...new Map(entries.filter(({ id }) => id).map((entry) => [entry.id, entry])).values()]
    .sort((a, b) => (a.date ?? Infinity) - (b.date ?? Infinity) || 0)
    .map((entry, order) => {
      const { id, title, poster, type, episodes } = toCard(entry);
      return {
        id,
        title,
        poster,
        type,
        episodes,
        isCurrent: id === currentId,
        isMovie: /^movie$/i.test(type || ''),
        season: seasonNumber(title),
        part: Number(title?.match(/\bpart\s*(\d+)/i)?.[1]) || null,
        order,
      };
    });
