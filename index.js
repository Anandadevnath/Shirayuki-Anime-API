import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import env from "./src/config/env.js";
import hianimeRouter from "./src/hianime/router/index.js";
import anikotoRouter from "./src/anikoto/router/index.js";
import animexRouter from "./src/animex/router/index.js";
import reanimeRouter from "./src/reanime/router/index.js";
import scraplingRouter from "./src/scrapling/router/index.js";
import anvRouter from "./src/anv/router/index.js";
import anikageRouter from "./src/anikage/router/index.js";
import miruroRouter from "./src/miruro/router/index.js";
import anilightRouter from "./src/anilight/router/index.js";
import animotvslashRouter from "./src/animotvslash/router/index.js";
import animefrenzyRouter from "./src/animefrenzy/router/index.js";
import anipmRouter from "./src/anipm/router/index.js";
import nexusRouter from "./src/nexus/router/index.js";
import xanimeRouter from "./src/xanime/router/index.js";
import { createHybridRouter } from "./src/hybrid/router/index.js";
import { API_CATALOG } from "./src/ui/catalog.js";
import { renderLandingPage, renderProviderPage } from "./src/ui/landing.js";
import { createPlayPage } from "./src/ui/play-page.js";
import { getRequestOrigin } from "./src/utils/request-origin.js";

const app = new Hono();

// Middleware
app.use("*", logger());
app.use("*", cors());

// Root — HTML API explorer (raw catalog available at /endpoints.json)
app.get("/", (c) => {
  c.header("Cache-Control", "no-store, no-cache, must-revalidate");
  c.header("Pragma", "no-cache");
  c.header("Expires", "0");
  return c.html(renderLandingPage());
});

app.get("/endpoints.json", (c) => {
  c.header("Cache-Control", "no-store, no-cache, must-revalidate");
  return c.json({ message: "Shirayuki-Anime-API", ...API_CATALOG });
});

// One explorer page per provider (e.g. /p/hianime).
app.get("/p/:id", (c) => {
  c.header("Cache-Control", "no-store, no-cache, must-revalidate");
  const html = renderProviderPage(c.req.param("id"), getRequestOrigin(c));
  if (!html) {
    return c.json({ success: false, message: "Unknown provider" }, 404);
  }
  return c.html(html);
});

// API routes. Every provider also gets /play, a page that plays its /episode/sources through hls.js.
const PROVIDER_ROUTERS = {
  hianime: hianimeRouter,
  anikoto: anikotoRouter,
  animex: animexRouter,
  reanime: reanimeRouter,
  anv: anvRouter,
  anikage: anikageRouter,
  miruro: miruroRouter,
  anilight: anilightRouter,
  animotvslash: animotvslashRouter,
  animefrenzy: animefrenzyRouter,
  xanime: xanimeRouter,
  anipm: anipmRouter,
  nexus: nexusRouter,
  // Made of all the others: it calls their routes inside this process.
  hybrid: createHybridRouter(app),
};
for (const [id, router] of Object.entries(PROVIDER_ROUTERS)) {
  app.route(`/api/v2/${id}/play`, createPlayPage(`/api/v2/${id}/episode/sources`));
  app.route(`/api/v2/${id}`, router);
}
app.route("/api/v2/scrapling", scraplingRouter);

// Render health check (render.yaml healthCheckPath).
app.get("/health", (c) => c.json({ success: true }));

app.notFound((c) => {
  return c.json(
    {
      success: false,
      message: "Endpoint not found",
    },
    404,
  );
});

app.onError((err, c) => {
  console.error("Server error:", err);
  return c.json(
    {
      success: false,
      error: err.message,
    },
    500,
  );
});

const port = env.PORT;
console.log(`http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});
