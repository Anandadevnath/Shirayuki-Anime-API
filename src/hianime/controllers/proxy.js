import { proxyStream } from '../scraper/proxy.js';
import { badRequest } from '../../utils/anime-shape.js';
import { createProxyController } from '../../utils/controller.js';

const INVALID_URL = 'A valid http(s) url query parameter is required';

export const hianimeProxyController = createProxyController((url, c) => {
  if (!/^https?:\/\//i.test(url)) throw badRequest(INVALID_URL);
  return proxyStream({ url, referer: c.req.query('ref'), basePath: '/api/v2/hianime/proxy' });
}, INVALID_URL);
