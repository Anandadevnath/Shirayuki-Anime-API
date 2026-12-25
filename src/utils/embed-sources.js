import { resolveMegaplay } from '../hianime/scraper/megaplay.js';
import { badRequest } from './anime-shape.js';

// Episode servers and sources for providers whose servers are megaplay embeds.
// `servers` is { sub: [...], dub: [...] } with { name, serverId, category, embed } entries.

export const parseEpisode = (ep) => {
  const episode = Number(ep);
  if (!Number.isInteger(episode) || episode < 1) throw badRequest('ep must be a positive integer');
  return episode;
};

// megaplay names episodes by AniList id, so it can stream any title whose id is known.
export const megaplayServer = (anilistId, episode, category) => ({
  name: 'MegaPlay',
  serverId: 'megaplay',
  category,
  embed: `https://megaplay.buzz/stream/ani/${anilistId}/${episode}/${category}`,
});

// Same keys/order as the hianime episode-sources response.
export const resolveEmbedSources = async ({ source, episode, servers, category, server }) => {
  const pool = servers[category] || [];
  const wanted = String(server || '').toLowerCase();
  const picked = pool.filter(({ serverId }) => serverId === wanted);
  let found = null;
  let used = null;
  let failure = null;
  for (const candidate of picked.length ? picked : pool) {
    try {
      found = await resolveMegaplay(Buffer.from(candidate.embed).toString('base64'));
      used = candidate;
      break;
    } catch (error) {
      failure = error.message;
    }
  }
  return {
    source,
    episodeId: String(episode),
    category,
    server: used?.name ?? null,
    embed: used?.embed ?? pool[0]?.embed ?? null,
    streamResolved: Boolean(found),
    reason: found ? null : 'resolution-failed',
    note: found ? null : failure || `No ${category} stream for this episode`,
    link: found?.link ?? null,
    // The seek-preview sprite track is no subtitle.
    tracks: (found?.tracks || []).filter(({ kind }) => kind !== 'thumbnails'),
    intro: found?.intro ?? null,
    outro: found?.outro ?? null,
    referer: null,
  };
};
