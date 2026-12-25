import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import env from "./src/config/env.js";
import anikotoListingsRouter from "./src/anikoto/router/listings.js";
import anikotoEpisodeServersRouter from "./src/anikoto/router/episode-servers.js";
import anikotoEpisodeSourcesRouter from "./src/anikoto/router/streaming-server.js";
import anikotoProxyRouter from "./src/anikoto/router/proxy.js";
import animexListingsRouter from "./src/animex/router/listings.js";
import animexEpisodeServersRouter from "./src/animex/router/episode-servers.js";
import animexEpisodeSourcesRouter from "./src/animex/router/streaming-server.js";
import animexProxyRouter from "./src/animex/router/proxy.js";
import reanimeListingsRouter from "./src/reanime/router/listings.js";
import reanimeEpisodeServersRouter from "./src/reanime/router/episode-servers.js";
import reanimeEpisodeSourcesRouter from "./src/reanime/router/streaming-server.js";
import reanimeProxyRouter from "./src/reanime/router/proxy.js";
import hianimeListingsRouter from "./src/hianime/router/listings.js";
import hianimeEpisodeServersRouter from "./src/hianime/router/episode-servers.js";
import hianimeEpisodeSourcesRouter from "./src/hianime/router/streaming-server.js";
import hianimeProxyRouter from "./src/hianime/router/proxy.js";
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

// API Routes
app.route("/api/v2/hianime", hianimeListingsRouter);
app.route("/api/v2/hianime/episode", hianimeEpisodeServersRouter);
app.route("/api/v2/hianime/episode/sources", hianimeEpisodeSourcesRouter);
app.route("/api/v2/hianime/proxy", hianimeProxyRouter);

app.route("/api/v2/anikoto", anikotoListingsRouter);
app.route("/api/v2/anikoto/episode", anikotoEpisodeServersRouter);
app.route("/api/v2/anikoto/episode/sources", anikotoEpisodeSourcesRouter);
app.route("/api/v2/anikoto/proxy", anikotoProxyRouter);

app.route("/api/v2/animex", animexListingsRouter);
app.route("/api/v2/animex/episode", animexEpisodeServersRouter);
app.route("/api/v2/animex/episode/sources", animexEpisodeSourcesRouter);
app.route("/api/v2/animex/proxy", animexProxyRouter);

app.route("/api/v2/reanime", reanimeListingsRouter);
app.route("/api/v2/reanime/episode", reanimeEpisodeServersRouter);
app.route("/api/v2/reanime/episode/sources", reanimeEpisodeSourcesRouter);
app.route("/api/v2/reanime/proxy", reanimeProxyRouter);

app.route("/api/v2/scrapling", scraplingRouter);

// anv.to: catalog is open JSON; streams need a session cookie that Scrapling's
// stealth browser obtains once per process (see src/anv/_shared.js).
app.route("/api/v2/anv/play", createPlayPage("/api/v2/anv/episode/sources"));
app.route("/api/v2/anv", anvRouter);

app.route("/api/v2/anikage/play", createPlayPage("/api/v2/anikage/episode/sources"));
app.route("/api/v2/anikage", anikageRouter);

app.route("/api/v2/miruro/play", createPlayPage("/api/v2/miruro/episode/sources"));
app.route("/api/v2/miruro", miruroRouter);

app.route("/api/v2/anilight/play", createPlayPage("/api/v2/anilight/episode/sources"));
app.route("/api/v2/anilight", anilightRouter);

app.route("/api/v2/animotvslash/play", createPlayPage("/api/v2/animotvslash/episode/sources"));
app.route("/api/v2/animotvslash", animotvslashRouter);

app.route("/api/v2/animefrenzy/play", createPlayPage("/api/v2/animefrenzy/episode/sources"));
app.route("/api/v2/animefrenzy", animefrenzyRouter);

app.route("/api/v2/xanime/play", createPlayPage("/api/v2/xanime/episode/sources"));
app.route("/api/v2/xanime", xanimeRouter);

app.route("/api/v2/anipm/play", createPlayPage("/api/v2/anipm/episode/sources"));
app.route("/api/v2/anipm", anipmRouter);

app.route("/api/v2/nexus/play", createPlayPage("/api/v2/nexus/episode/sources"));
app.route("/api/v2/nexus", nexusRouter);

// Built-in HLS player preview page (plays proxyM3u8 through hls.js).
app.route("/api/v2/hianime/play", createPlayPage("/api/v2/hianime/episode/sources"));

app.route("/api/v2/anikoto/play", createPlayPage("/api/v2/anikoto/episode/sources"));

app.route("/api/v2/animex/play", createPlayPage("/api/v2/animex/episode/sources"));

// reanime streams are resolved server-side (WASM de-obfuscation + XOR-decrypted
// playlist) and served through /proxy, so it uses the same HLS player page.
app.route("/api/v2/reanime/play", createPlayPage("/api/v2/reanime/episode/sources"));

// One provider made of all the others. It calls the routes above inside this process.
app.route("/api/v2/hybrid/play", createPlayPage("/api/v2/hybrid/episode/sources"));
app.route("/api/v2/hybrid", createHybridRouter(app));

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
