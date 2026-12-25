const SHARED_TTL_MS = 60 * 1000;

// Requests for one key share the same upstream answer for a minute. A failure is not kept.
export const shareRequests = (fetchOne) => {
  const shared = new Map(); // key -> promise
  return (key) => {
    if (!shared.has(key)) {
      const request = fetchOne(key);
      shared.set(key, request);
      request.then(
        () => setTimeout(() => shared.delete(key), SHARED_TTL_MS).unref(),
        () => shared.delete(key),
      );
    }
    return shared.get(key);
  };
};
