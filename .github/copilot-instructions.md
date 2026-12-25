<!-- Short, focused guidance for AI coding agents working on this repo -->
# Copilot instructions — Tuten Live

Purpose
- Help an AI agent become productive quickly: architecture, common workflows, keys files, and code patterns.

Architecture overview
- Frontend: Vite + React app at project root. Dev server: `npm run dev` (see [package.json](package.json)).
- Backend: small Express service in [backend/server.js](backend/server.js). Start with `cd backend && npm start`.
- Static assets served from [public/](public). Production uses `vite build` + the provided `nginx.conf`/Docker setup.

Key files to inspect
- App entry: [src/main.jsx](src/main.jsx)
- Main UI & product list: [src/App.jsx](src/App.jsx)
- Payments client helper: [src/mpesa.js](src/mpesa.js)
- Backend payment endpoints + OAuth flow: [backend/server.js](backend/server.js)
- Email sender: [src/email.js](src/email.js)
- Dev server config: [vite.config.js](vite.config.js)
- Container/deploy manifests: [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml), [render.yaml](render.yaml)

Developer workflows (concrete)
- Frontend dev: run `npm install` then `npm run dev` at repo root. Vite runs on port 3000 (configurable in `vite.config.js`).
- Frontend build: `npm run build` and `npm run preview` to test the production bundle.
- Backend dev/run: `cd backend && npm install && npm start` (server listens on PORT or 3001). Health check: `GET /health`.
- Docker: use `docker-compose.yml` or build the `Dockerfile` referenced in root for containerized deploys.

Environment & secrets (discoverable keys)
- Backend expects M-Pesa credentials in `.env`: `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_SHORTCODE`, `MPESA_CALLBACK_URL`.
- Frontend/backend origin: `FRONTEND_URL` is used by server CORS logic in [backend/server.js](backend/server.js).

Important runtime behavior
- Backend chooses M-Pesa base URL based on `NODE_ENV` (sandbox vs production). OAuth token exchange happens in `getToken()`.
- Requests to M-Pesa are guarded by an `AbortController` timeout (30s) — handle `AbortError` explicitly.
- Phone formatting is centralized in `formatPhone()` in the backend; follow that format when constructing samples.

Project-specific patterns & pitfalls
- No DB present: callbacks are logged and a TODO exists in `backend/server.js` to persist/process callbacks.
- Frontend product data is inlined in `src/App.jsx` as `PRODUCTS` — adding sample items here is acceptable for UI work.
- Image fallbacks: `onError` handlers in components hide missing images and paint gradient backgrounds.
- Use the existing fetch/JSON patterns when calling internal APIs (keep consistent error handling and response parsing).

What to change/where to add code
- Add server-side persistence and callback verification in [backend/server.js](backend/server.js) (TODO marked).
- To add new API endpoints, follow the Express pattern and include logging, validation, and timeout handling.

If you need to run or debug locally
- Start frontend: `npm run dev` (root). Start backend: `cd backend && npm start`.
- Health endpoints: backend `http://localhost:3001/health` (port may differ).

When opening PRs
- Keep changes small and focused. Reference files above. For payment changes include: how tokens are stored/rotated, and example requests/responses.

Questions / feedback
- If anything is unclear or you want more examples (e.g., a sample mpesa request/response flow), tell me which area to expand.
