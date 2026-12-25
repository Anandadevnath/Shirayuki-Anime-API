// Rankings that a provider has no page for are cut by score from many of its
// listing pages. An entry is { card, score, ... }.

const RANKING_PAGE_SIZE = 30;
const LIST_TTL_MS = 6 * 60 * 60 * 1000;

// Reads pages first..last, 5 at a time. `fetchPage(page)` returns the entries of one page.
export const readPages = async (fetchPage, first, last) => {
  const found = new Map();
  for (let page = first; page <= last; page += 5) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(5, last - page + 1) }, (_, i) => fetchPage(page + i)),
    );
    // The order can shift while reading, so a title may show up twice.
    for (const entry of batch.flat()) found.set(entry.card.id, entry);
  }
  return [...found.values()];
};

// Upstreams answer 429 to too many quick requests, so the reads of one provider run
// one at a time and their result is kept for hours. A failed read is not kept.
export const createReadOnce = () => {
  const lists = new Map();
  let lastRead = Promise.resolve();
  return (read) => {
    const cached = lists.get(read);
    if (cached && Date.now() < cached.expiresAt) return cached.list;
    const list = lastRead.then(read);
    lastRead = list.catch(() => lists.delete(read));
    lists.set(read, { list, expiresAt: Date.now() + LIST_TTL_MS });
    return list;
  };
};

export const rankingPage = (entries, page) => {
  const totalPages = Math.max(1, Math.ceil(entries.length / RANKING_PAGE_SIZE));
  return {
    results: entries.slice((page - 1) * RANKING_PAGE_SIZE, page * RANKING_PAGE_SIZE).map(({ card }) => card),
    pagination: { currentPage: page, hasNextPage: page < totalPages, totalPages },
  };
};

// The rankings of a provider that lists by popularity and by score but cannot filter by score.
// `popular`, `popularTv` and `tvByScore` read one page of 50 as { items, pagination }, whose items
// have `score` (out of 100, 0 when unscored) and `year`. Cut like the ones of anv.
export const createScoreRankings = ({ popular, popularTv, tvByScore, toCard }) => {
  const readOnce = createReadOnce();
  const entriesOf = ({ items }) =>
    items.map((item) => ({ card: toCard(item), score: item.score ?? 0, year: item.year }));
  const readTop = () => readPages(async (page) => entriesOf(await popular(page)), 1, 12);
  const readTopTv = () => readPages(async (page) => entriesOf(await popularTv(page)), 1, 30);
  // Unscored titles come last in the score sort, so find the last page that still
  // shows a score and read the pages up to it.
  const readLowestTv = async () => {
    let lo = 1;
    let hi = (await tvByScore(1)).pagination.totalPages;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if ((await tvByScore(mid)).items.some(({ score }) => score > 0)) lo = mid;
      else hi = mid - 1;
    }
    const entries = await readPages(async (page) => entriesOf(await tvByScore(page)), Math.max(1, lo - 4), lo);
    return entries.sort((a, b) => a.score - b.score);
  };
  const rankings = new Map([
    ['top-rated', { read: readTop, keep: ({ score }) => score >= 85 }],
    ['overrated', { read: readTop, keep: ({ score }) => score >= 55 && score < 65 }],
    ['underrated', { read: readTopTv, keep: ({ score }, i) => i >= 600 && score >= 75 && score < 85 }],
    ['worst-rated', { read: readLowestTv, keep: ({ score }) => score > 0 && score < 55 }],
    ['classics', { read: readTopTv, keep: ({ score, year }) => score >= 75 && year && year <= 2005 }],
  ]);
  return {
    names: [...rankings.keys()],
    // Null for a category that is not a ranking.
    read: async (category, page) => {
      const ranking = rankings.get(category);
      return ranking ? rankingPage((await readOnce(ranking.read)).filter(ranking.keep), page) : null;
    },
  };
};
