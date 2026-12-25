import { ANIKOTO_BASE_URL, ajaxGet } from '../_shared.js';
import { fetchMegaplayStream } from '../../hianime/scraper/megaplay.js';

// Step 2 -> 4 of the anikoto stream chain for a single server button.
// `linkId` is the server button's data-link-id token.
export const resolveEpisodeLink = async ({ linkId, referer }) => {
  const serverData = await ajaxGet(
    `/ajax/server?get=${encodeURIComponent(linkId)}`,
    referer || `${ANIKOTO_BASE_URL}/`,
  );

  const embedUrl = serverData?.result?.url || null;
  if (!embedUrl) {
    throw new Error('Server link is expired or unavailable — retry to get a fresh one');
  }
  const skipData = serverData?.result?.skip_data || null;

  const { stream, decrypted } = await fetchMegaplayStream(embedUrl, `${ANIKOTO_BASE_URL}/`);
  return {
    ...stream,
    tracks: Array.isArray(decrypted.tracks) ? decrypted.tracks : stream.tracks,
    intro: skipData?.intro || stream.intro || null,
    outro: skipData?.outro || stream.outro || null,
  };
};
