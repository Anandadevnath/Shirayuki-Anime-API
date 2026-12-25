# Hybrid demo

A small page that uses only the `/api/v2/hybrid` endpoints of Shirayuki-Anime-API. No build step and nothing to install.

1. In the repo root: `npm run dev` (port 4000)
2. In `hybrid-demo`: `npm start`, then open http://localhost:5173

The API address is the `API` constant at the top of `app.js`. The bar at the bottom of the page lists the API calls that the current view made, with their time and provider. `npm test` checks the helpers in `lib.js`.
