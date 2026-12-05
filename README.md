# MATCH MEMORY

MATCH MEMORY is a React/Vite and Express app for reconstructing cricket match events. Its showcase fixtures remain simulated; live fixtures and scores are optionally loaded from SportMonks.

## Run locally

```powershell
npm ci
npm run dev
```

The Vite client runs on port 5173 and proxies `/api` requests to the Express API on port 3001. Run `npm test` for the feed, personalization, AI-fallback, and API integration tests.

For a production-style local run, build the client and start Express:

```powershell
npm run build
npm start
```

Express serves the built client and API from the same origin. Set `PORT` to change the server port.

## AI configuration

Gemini requests are made only by the backend. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` there; never use a `VITE_`-prefixed key or put a key in browser code. `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`. When the key is missing or Gemini returns an invalid/error response, the app uses the clearly labelled, feed-grounded demo writer.

Live and upcoming cricket fixtures use the SportMonks Cricket API. Set `SPORTMONKS_CRICKET_API_TOKEN` in the backend `.env` file. The dashboard requests live scores and fixtures for the next seven days; provider plan coverage and quotas apply. The token is sent only from the backend. Without it, live fixtures are unavailable and simulated showcase cards remain clearly labelled.

## Demo persistence and limitations

The app uses validated JSON files under `data/` by default:

- `profile.json` stores the single demo fan's Match DNA.
- `match-sessions.json` stores the single demo fan's leave/return checkpoints.
- `memory.json` stores generated recaps and bookmarked events.

Writes use queued, atomic file replacement so a partial write does not leave malformed JSON. This is a local, single-process demo store—not a database, account system, or multi-user persistence layer. It has no authentication or per-user isolation and must not be used for production user data. Set `MATCH_MEMORY_DATA_DIR` to use a different local directory. For deployment, replace this store with a transactional database and add authentication/authorization.

The India–Australia showcase has a deterministic 20-over ball-by-ball feed. Returning advances the visible checkpoint through that existing feed; scores are not generated independently of events. The England–South Africa and Pakistan–New Zealand cards are simulated summary snapshots and do not have delivery feeds.

The SportMonks dashboard cards are read-only live-score/fixture options; match tracking and AI recaps still use the deterministic simulated India–Australia feed. Provider coverage depends on the subscription, and the cards do not link to a video broadcast.

## Main API routes

- `GET /api/health`, `/api/profile`, `/api/matches`, `/api/live-matches`, `/api/matches/:matchId`, `/api/matches/:matchId/events`
- `PUT /api/profile`
- `POST /api/match-sessions/:matchId/start`, `GET /api/match-tracking/:matchId`, `POST /api/match-tracking/:matchId/step-away`, `POST /api/match-tracking/:matchId/return`
- `GET /api/match-sessions`
- `POST /api/recap`, `GET /api/recaps`, `GET /api/recaps/:recapId`
- `POST /api/butterfly-effect`, `POST /api/butterfly-effect/scenario`, `POST /api/whats-next`
- `GET /api/memory`, `GET/POST /api/bookmarks`, `DELETE /api/bookmarks/:bookmarkId`
