// Pure helpers, checked by lib.test.js.

// "#/watch/one-piece-1/one-piece-1~1" gives ['watch', 'one-piece-1', 'one-piece-1~1'].
export const parseHash = (hash) => {
  try {
    return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return ['not-found'];
  }
};

export const toHash = (...parts) => `#/${parts.map(encodeURIComponent).join('/')}`;

export const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

// The intro or outro that is playing at `time`, if any.
export const skipAt = (time, { intro, outro }) => {
  const inside = (part) => part && part.end > part.start && time >= part.start && time < part.end;
  if (inside(intro)) return { label: 'Skip intro', to: intro.end };
  if (inside(outro)) return { label: 'Skip outro', to: outro.end };
  return null;
};

// One group per provider, in the order that the API lists them. Auto has no provider and is left out.
export const groupByProvider = (servers) => {
  const groups = new Map();
  for (const server of servers) {
    if (!server.provider) continue;
    groups.set(server.provider, [...(groups.get(server.provider) || []), server]);
  }
  return [...groups];
};

// Providers disagree about the default track, so prefer English, and full dialogue over signs or episode names.
export const pickTrack = (tracks) => {
  const score = ({ label = '', default: preferred }) =>
    (/\benglish\b/i.test(label) ? 4 : 0) + (/signs|songs|episode name|dubtitle/i.test(label) ? 0 : 2) + (preferred ? 1 : 0);
  return tracks.reduce((best, track) => (!best || score(track) > score(best) ? track : best), null);
};
