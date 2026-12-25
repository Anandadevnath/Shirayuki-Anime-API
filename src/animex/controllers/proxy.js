import { proxyStream } from '../scraper/proxy.js';
import { createProxyController } from '../../utils/controller.js';

export const animexProxyController = createProxyController((url, c) =>
  proxyStream({ url, referer: c.req.query('ref'), origin: c.req.query('orig'), basePath: '/api/v2/animex/proxy' }),
);
