// Rankings that a provider has no page for are cut by score from many of its
// listing pages. An entry is { card, score, ... }.

export const RANKING_PAGE_SIZE = 30;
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
