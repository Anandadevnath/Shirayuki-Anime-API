import { fetchRecommendedTitles } from '../../utils/anilist.js';
import { getExternalIds } from '../../utils/external-ids.js';
import { getHianimeEpisodes } from './anime.js';
import { getHianimeEpisodeServers } from './episode-servers.js';
import { getHianimeSearch } from './search.js';
import { tidy } from './seasons.js';

const MAX_RECOMMENDATIONS = 12; // one upstream search each
const PARALLEL_SEARCHES = 4;

// hianime.at shows no MAL id, but its embed urls carry one (".../stream/mal/21/1/sub").
const fetchMalId = async (animeId) => {
  const { episodes } = await getHianimeEpisodes({ animeId });
  if (!episodes.length) return null; // not aired yet
  const { servers } = await getHianimeEpisodeServers({ episodeId: episodes[0].episodeId });
  const ids = [...servers.sub, ...servers.dub].map(({ embed }) => embed?.match(/\/mal\/(\d+)\//)?.[1]);
  return Number(ids.find(Boolean)) || null;
};

export const getHianimeIds = async ({ animeId } = {}) => ({
  id: animeId,
  ...(await getExternalIds({ malId: await fetchMalId(animeId) })),
});

// The search result that is the wanted title. Same-named titles are told apart by type.
export const pickTitle = (results, { title, jname, type }) => {
  const names = [title, jname].map(tidy).filter(Boolean);
  const same = results.filter((r) => [r.title, r.jname].some((name) => names.includes(tidy(name))));
  return same.find((r) => tidy(r.type) === tidy(type)) ?? same[0] ?? null;
};

// The page's own "Recommended For You" block is random, so take AniList's list and find each title here.
export const getHianimeRecommendations = async ({ animeId } = {}) => {
  const malId = await fetchMalId(animeId);
  const wanted = malId ? (await fetchRecommendedTitles(malId)).slice(0, MAX_RECOMMENDATIONS) : [];
  const found = [];
  let lastError = null;
  for (let i = 0; i < wanted.length; i += PARALLEL_SEARCHES) {
    const batch = wanted.slice(i, i + PARALLEL_SEARCHES).map(async (item) => {
      try {
        return pickTitle((await getHianimeSearch({ q: item.title })).results, item);
      } catch (err) {
        lastError = err;
        return null;
      }
    });
    found.push(...(await Promise.all(batch)));
  }
  const recommendations = [...new Map(found.filter((r) => r && r.id !== animeId).map((r) => [r.id, r])).values()];
  if (!recommendations.length && lastError) throw lastError; // do not cache an outage as "none"
  return { id: animeId, recommendations };
};
