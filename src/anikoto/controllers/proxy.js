import { proxyStream } from '../../hianime/scraper/proxy.js';
import { createProxyController } from '../../utils/controller.js';

export const anikotoProxyController = createProxyController((url, c) =>
  proxyStream({ url, referer: c.req.query('ref'), basePath: '/api/v2/anikoto/proxy' }),
);
