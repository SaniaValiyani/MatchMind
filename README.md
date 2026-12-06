# MatchMind — Never miss the moments that matter

MatchMind is an attention-aware cricket companion prototype. It replays a real historical T20 chase from Cricsheet through a clearly labelled simulation, so the core experience works without paid sports feeds, cloud AI, or a laptop-hosted model.

> **Demo notice:** Match progression and commentary are simulated using historical Cricsheet ball-by-ball data. The fixture is a replay, not live cricket coverage. Fantasy points are illustrative calculations, not official platform scores.

## What works

- **WATCH NOW alerts:** Contextual, explainable Routine / Interesting / Major / Critical classifications. Routine balls stay in the timeline; only Major and Critical moments trigger alerts.
- **Browser alerts:** Click **Enable alerts** in the header and allow permission to receive WATCH NOW notifications in another tab. If permission was blocked, change this site's Notifications setting in your browser and retry. Alerts use the site's service worker and require localhost or HTTPS; keep MatchMind open. This is not a push service for a closed browser.
- **Tactical reads:** Illustrative field-setting ideas explain possible responses to spin, pace, and chase pressure. The historical data does not record actual field placements or bowling styles.
- **Cricket replay centre:** Opening the Cricket page resumes a paused replay automatically; commentary and glossary meanings update with each recorded delivery (about every eight seconds while connected). Pause, reset, and manual next-ball controls remain available. One WebSocket connection advances the replay and broadcasts each delivery to other open tabs.
- **Catch-up:** Select overs and get a summary calculated from recorded deliveries, including the score change and key moments. Optional local Qwen can prioritize verified facts; it does not generate match facts.
- **Match assistant:** Answers use verified values from the local match data. Optional Ollama/Qwen3 can select from a whitelist of fact IDs; the server—not the model—renders the answer.
- **Player and fantasy analysis:** Batter runs, balls, strike rate, and transparent prototype batting points for lineup decisions. Player reads and head-to-head comparisons explain strike rate and boundary contribution from recorded deliveries; optional Groq selects only from server-generated, validated insight IDs.
- **Multi-sport workbench:** Sport-specific rules, terminology, metrics, and event definitions for football, cricket, basketball, tennis, Formula 1, badminton, and Kabaddi. Select a returned football match, NBA game, or historical F1 session to open its match dashboard. After loading NBA games, scores are checked about once a minute while that dashboard remains open. Other sports have an optional local sample replay with a scoreboard, event timeline, player contributions, catch-up summary, and automatically explained glossary terms. Every sample event is fictional and explicitly labelled.
- **Rules and regulations:** Each sport dashboard includes a concise guide to the requested playing regulations, with governing-body references and a reminder that event rules can vary.
- **Sports records:** Sport pages with curated records show the competition/format, record value, holder, date/event, and source link. These are reference facts, not live API data; career records can change, so use the linked sources for current standings.
- **Sport navigation:** The home page links to separate Cricket, Football, Basketball, Tennis, Formula 1, Badminton, and Kabaddi pages in the sidebar. Sport pages focus on match tools and insights; historical and simulated data remain clearly labelled.
- **Catch-up action:** Cricket's **Catch me up** and **Grounded summary** buttons summarize the selected over range. Other-sport sample dashboards summarize only the fictional events already played in that sample.
- **Commentary explainer:** There is no live commentary stream connected. Cricket narration is generated from each recorded historical ball; other-sport sample replays generate fictional commentary. Fans can paste or dictate commentary with browser-supported microphone speech recognition, or upload permitted audio, for explanations at beginner, intermediate, or expert level. Voice input is user-started, may be processed by the browser's speech service, and requires permission; it does not capture a broadcast automatically. Optional Groq selects only terms found in supplied commentary; glossary definitions remain server-authored.
- **Permitted audio transcription:** With explicit consent and a backend Groq key, audio up to 25 MB can be transcribed using Groq Whisper and passed through the same glossary. MatchMind does not persist the upload.
- **Ask MatchMind:** Cricket questions use verified current replay facts. Other sports can answer matched glossary, rule, and metric questions; they do not have live match context unless a provider feed is explicitly connected.
- **Momentum analysis:** Pandas/NumPy calculate recent-over trends from deliveries already reached in the replay. Scikit-learn IsolationForest marks exploratory outliers only; this unvalidated model never triggers alerts.
- **Comfortable viewing:** A softer, lower-glare color palette and larger text can be toggled in the header.
- **SQLite:** Cricsheet deliveries and simulation state persist locally and reset to a seeded starting point with the reset control.
- **Responsive interface:** Built with React, Vite, CSS, Lucide icons, and Recharts.

## Architecture

```text
frontend/  React + Vite single-page app
    │ REST + WebSocket
backend/   FastAPI API, contextual event rules, sport profiles, optional Groq/Ollama evidence selection
    │
SQLite     deterministic simulated delivery feed and simulation cursor
```

The event classifier is deliberately transparent and rule-based: it considers wickets, boundaries, score milestones, partnership milestones, wickets in hand, runs required, balls remaining, and required run rate. This prototype does not train a statistical model; its current significance model is an explainable cricket-rules baseline. A held-out Cricsheet evaluation set and a validated ML model are follow-up work.

## Free sports-data provider research

Checked against provider documentation on 4 December 2026. There is no verified single free provider for reliable live scores and player statistics across all seven sports. Do not label a cached, replayed, or simulated feed as live.

| Sport | Free source assessed | Coverage and limits | Public-deployment notes |
|---|---|---|---|
| Football | [OpenLigaDB](https://www.openligadb.de/) | No API key; current and historical match schedules/results for community-maintained leagues. During games, its terms recommend at most one poll every 30–60 seconds per league. No full player-stat feed was verified. | Data is community-entered and may be incomplete or wrong. Attribute OpenLigaDB and comply with ODbL 1.0; linked team artwork has separate rights. |
| Cricket | [Cricsheet](https://cricsheet.org/downloads/) | Historical ball-by-ball files; player and match metrics can be calculated locally. Not a live API. | ODC-By 1.0 attribution is required. [Cricket Data](https://cricketdata.org/pricing/) advertises free live access at 100 API hits/day, but its [terms](https://cricketdata.org/terms-of-use/) restrict use to personal, non-commercial purposes. Do not use it for the public deployment without written permission. |
| Basketball | [BALLDONTLIE NBA API](https://docs.balldontlie.io/) | Free account/API key; free tier lists teams, players, and games, with 5 requests/minute. Data spans 1946 onward. Match scores/status can be refreshed while the dashboard is open; game-player stats need an eligible paid/trial plan. | Its [terms](https://www.balldontlie.io/terms) permit lawful commercial and personal use subject to third-party rights; use server-side caching and stay within the free quota. |
| Tennis | [TheSportsDB](https://www.thesportsdb.com/documentation) | Free key `123`, 30 requests/minute; tennis leagues/events and limited player lookups. Its 2-minute livescore and modern v2 API are premium; comprehensive player statistics/live match coverage were not verified on free access. | Its [terms](https://www.thesportsdb.com/docs_terms_of_use.php) limit free access to development/testing and specify paid plans for published app-store or commercial uses. Confirm public-web-app permission before integration. |
| Formula 1 | [OpenF1](https://openf1.org/) | Historical sessions since 2023, telemetry, timing, position, and driver data; no key; 3 requests/second and 30/minute. Live access is paid. | Provider describes free access as for personal use and asks other use cases to contact them. Seek permission before using it on a public service. |
| Badminton | [TheSportsDB](https://www.thesportsdb.com/api.php) / [BWF Match Centre](https://match-centre.bwfbadminton.com/) | TheSportsDB exposes limited league/event metadata (including Olympic badminton), but no reliable free live score/player-stat feed was verified. BWF provides a public Match Centre but no documented public developer API was found. | Do not scrape the BWF site or assume its data is reusable. Use licensed data or clearly labelled historical/simulated fixtures until an approved API is available. |
| Kabaddi | No feed connected | No verified free live score or player-stat API is integrated. The dashboard uses a clearly labelled fictional sample replay. | Use an authorized data source before presenting real match data. |

**Implementation and availability:** Cricsheet remains the historical cricket replay. OpenLigaDB football matchdays are fetched on demand with caching and ODbL attribution; recorded goal importance is a contextual assessment, not live monitoring or a push alert. BALLDONTLIE NBA game listings and scores are available only when `BALLDONTLIE_API_KEY` is configured; after the user loads a date, the dashboard polls about once per minute (below the documented free-tier request limit). Per-game player stats are implemented for accounts with the required plan; a free API key alone does not grant that endpoint. OpenF1 historical sessions are disabled unless `MATCHMIND_OPENF1_USE_APPROVED=true` is set after you have permission for public use. Tennis, badminton, and Kabaddi have no connected live feed. Non-cricket local sample replays require no key and are not evidence of real match events or actual player performance. No feed should be described as real-time unless it explicitly supplies current, licensed live data.

### Cricket data attribution

The included [Cricsheet match fixture](./backend/data/1473511.json) is match 1473511: the 2025 Indian Premier League final, Royal Challengers Bengaluru vs Punjab Kings (3 June 2025). The original ball-by-ball database is provided by [Cricsheet](https://cricsheet.org/), under the [Open Data Commons Attribution License (ODC-By) 1.0](https://opendatacommons.org/licenses/by/1-0/). The accompanying [license text](./backend/data/LICENSE.txt) is retained with the fixture. The app creates simulated commentary from those historical deliveries; it does not represent live coverage.

Audio transcription is optional and disabled without a backend `GROQ_API_KEY`. The user must confirm permission in the UI; the API requires `X-Commentary-Consent: true`, accepts supported audio MIME types up to 25 MB, forwards the bytes to Groq Whisper, and does not store them. Only upload audio you are authorized to process; respect DRM, platform terms, privacy, and access controls.

## Requirements

- Windows PowerShell
- Python 3.11 (a project-local `.venv` is recommended)
- Node.js and npm
- Git
- Optional local AI: Ollama and `qwen3:4b`
- Optional Groq API key for evidence selection and audio transcription
- Optional BALLDONTLIE API key for NBA game listings

No paid API or service is required to run the local demo. The API works without Ollama.

## Run locally (PowerShell)

Open two PowerShell terminals.

### 1. Install backend packages in the existing virtual environment

From the project root:

```powershell
Set-Location -LiteralPath 'D:\vs code\MatchMind'
& '.\.venv\Scripts\python.exe' -m pip install -r '.\backend\requirements.txt'
```

### 2. Start the API

In the first terminal:

```powershell
Set-Location -LiteralPath 'D:\vs code\MatchMind'
& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --app-dir '.\backend' --env-file '.\backend\.env' --reload --host 127.0.0.1 --port 8000
```

Check `http://127.0.0.1:8000/api/health` or open the interactive API docs at `http://127.0.0.1:8000/docs`.

### 3. Install frontend packages and start Vite

In the second terminal:

```powershell
Set-Location -LiteralPath 'D:\vs code\MatchMind\frontend'
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Vite proxies REST and WebSocket requests to the local API.

### Tests and production build

From the project root:

```powershell
& '.\.venv\Scripts\python.exe' -m pytest '.\backend\tests' -q
Set-Location -LiteralPath 'D:\vs code\MatchMind\frontend'
npm run build
```

## Optional local Qwen3 fact selection

The verified assistant works without a model. To enable the optional local fact-selector, first install Ollama from its official Windows installer, then run:

```powershell
ollama pull qwen3:4b
$env:MATCHMIND_OLLAMA_ENABLED = 'true'
$env:MATCHMIND_OLLAMA_MODEL = 'qwen3:4b'
Set-Location -LiteralPath 'D:\vs code\MatchMind'
& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --app-dir '.\backend' --env-file '.\backend\.env' --reload --host 127.0.0.1 --port 8000
```

Ollama must remain running locally. The model can only select precomputed fact IDs; the API validates those IDs and constructs the factual answer. If the model is unavailable, the API reports a warning and returns the verified deterministic answer.

## Optional Groq features

Player comparison works without a Groq key and returns deterministic analysis from the recorded replay. To enable Groq to prioritize verified comparison insights, set the key in the backend process environment (never in Vite or frontend code):

```powershell
Set-Location -LiteralPath 'D:\vs code\MatchMind'
& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --app-dir '.\backend' --env-file '.\backend\.env' --reload --host 127.0.0.1 --port 8000
```

Put `GROQ_API_KEY` in `backend\.env` before starting the API; do not paste it into frontend code or commit it.

Groq is used as an evidence selector for player insights, commentary glossary terms, catch-up summaries, and match-assistant facts. The server calculates the facts and writes the displayed factual content; Groq cannot introduce scores, events, or statistics. If the key is missing or the provider is unavailable, the API returns verified deterministic content with a warning.

The same backend key enables Whisper transcription (`GROQ_WHISPER_MODEL` defaults to `whisper-large-v3-turbo`). Audio is sent to Groq only after explicit user consent. Groq account limits and model availability can change; transcription returns a clear error if the key or provider is unavailable.

For NBA game listings, set `BALLDONTLIE_API_KEY` in the backend process. The app caches requests and throttles calls to at most one every 12 seconds to stay within the documented free quota.

For a Render deployment, add keys in the service's Environment dashboard; never put secrets in `render.yaml` or frontend variables. Set `MATCHMIND_OPENF1_USE_APPROVED=true` only if you have confirmed OpenF1 permission for your specific public deployment.

## API keys and when MatchMind uses them

| Variable | Required? | Used when |
|---|---|---|
| `GROQ_API_KEY` | Optional | Backend evidence selection for player comparisons, commentary text, sport Q&A, catch-up, and the cricket assistant. The same key authorizes Groq Whisper when a user submits audio with explicit consent. Without it, text features use verified deterministic results (or optional local Ollama for match fact selection); audio transcription is unavailable. |
| `GROQ_MODEL` | Optional; defaults to `openai/gpt-oss-20b` | Selects the Groq chat model for the evidence-selection calls above. This is a model name, not a key. |
| `GROQ_WHISPER_MODEL` | Optional; defaults to `whisper-large-v3-turbo` | Selects the Groq transcription model only when consented audio is submitted. |
| `BALLDONTLIE_API_KEY` | Optional; needed only for NBA game listings | Sent by the backend when someone loads basketball games and for the automatic score refresh while that dashboard is open. Refreshes are cached and limited to about one request per minute. The free tier does not include player box scores. |
| `MATCHMIND_OPENF1_USE_APPROVED` | No key; defaults to disabled | Set to `true` only after you have permission for your public use. It enables on-demand historical F1 session lookups. |
| `MATCHMIND_CORS_ORIGINS` | Recommended in production | Comma-separated frontend origins, for example `https://your-app.vercel.app`. Sets allowed browser origins for REST and verifies WebSocket origins; this is not API authentication. If unset, the API allows all origins for easier local development. |
| `VITE_API_BASE_URL` | Required for a separate Vercel frontend | Public Render API base URL, for example `https://your-api.onrender.com`. This is a URL, not a secret, and is embedded in the frontend build. |
| `MATCHMIND_OLLAMA_ENABLED` | Optional; keep `false` on Render | Enables local Ollama fact selection. It needs Ollama running on the same machine and is not useful for a normal Render deployment. |

Football (OpenLigaDB) and historical cricket (bundled Cricsheet) require **no key**. OpenF1 historical lookups require permission but no API key; the permission switch is off by default. Tennis and badminton currently have no connected free live-data API, so their clearly labelled sample replays require no key. No TheSportsDB or badminton API key is used because those feeds are not integrated. Never put `GROQ_API_KEY` or `BALLDONTLIE_API_KEY` in a `VITE_*` variable or commit either key to Git.

For local development, edit `backend\.env` (ignored by Git) and add keys only for features you want to use. The checked-in `backend\.env.example` documents the same variables. Start Uvicorn with `--env-file '.\backend\.env'` as shown above; do not commit your populated `.env`.

```ini
# Optional values in backend\.env:
GROQ_API_KEY=your-groq-key
BALLDONTLIE_API_KEY=your-balldontlie-key
MATCHMIND_CORS_ORIGINS=http://localhost:5173
```

In Render, add backend variables in **Web Service → Environment**. In Vercel, add `VITE_API_BASE_URL` in **Project Settings → Environment Variables**, then redeploy the frontend. After the Vercel hostname is known, set `MATCHMIND_CORS_ORIGINS` on Render to that exact origin (and include a preview origin only if needed). The Vercel URL is public configuration; provider keys belong only in Render.

## API overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/match` | Current score and chase context |
| GET | `/api/events?limit=30` | Recent ball-by-ball events and attention labels |
| GET | `/api/players` | Player stats and prototype fantasy points |
| GET | `/api/players/analysis` | Verified batting metrics and definitions |
| POST | `/api/players/compare` | Compare two batters using current replay data |
| GET | `/api/ai/status` | Configured AI providers and active mode |
| POST | `/api/catchup` | Summarize a selected over range |
| POST | `/api/assistant` | Ask a match question grounded in local facts |
| GET | `/api/sports` | Six sport profiles and availability notices |
| GET | `/api/sports/{sport}` | Rules, regulations, events, metrics, terminology, and source status |
| POST | `/api/sports/{sport}/ask` | Answer supported sport questions from matched curated evidence |
| POST | `/api/commentary/explain` | Explain detected glossary terms at a selected level |
| POST | `/api/commentary/transcribe?sport=...&level=...` | Consent-gated Groq Whisper transcription (25 MB max) |
| GET | `/api/sports/football/matches` | On-demand OpenLigaDB football matchday results and contextual goal-event assessments |
| GET | `/api/sports/basketball/games?date=YYYY-MM-DD` | BALLDONTLIE NBA game listings (API key required) |
| GET | `/api/sports/basketball/games/{game_id}/player-stats` | NBA individual box-score lines (requires API key and provider plan entitlement) |
| GET | `/api/sports/formula1/sessions?year=YYYY` | Historical OpenF1 sessions (permission opt-in required) |
| GET | `/api/analytics/momentum` | Cricket replay-only momentum and exploratory outlier analysis |
| POST | `/api/simulation/control` | Pause/resume (`{"paused": true}`) |
| POST | `/api/simulation/step` | Advance one ball |
| POST | `/api/simulation/reset` | Reset to the demo starting point |
| WS | `/ws/live` | Live simulated score and event updates |

## Deploy a public demo (free tiers; account required)

The included [render.yaml](./render.yaml) and [frontend/vercel.json](./frontend/vercel.json) are deployment starting points. Create the GitHub repository first, push this source, then:

1. **Render:** Create a new Blueprint from the GitHub repository. The API health check is `/api/health`. Free services can sleep and cold-start. The free filesystem is temporary, so the SQLite simulation may reset on restart; do not treat it as durable storage.
2. **Render environment:** Keep `MATCHMIND_OLLAMA_ENABLED=false`. Add only the provider keys you intend to use. Once the Vercel URL exists, set `MATCHMIND_CORS_ORIGINS` to that origin. Optional feeds remain unavailable if their key/permission is absent.
3. **Vercel:** Import the same repository and set the project root directory to `frontend`. Add `VITE_API_BASE_URL` as the deployed Render API URL (for example `https://your-matchmind-api.onrender.com`), then deploy. Redeploy after changing that environment variable.
4. **Verify:** Open the Vercel URL, use the sidebar to open a sport page, load provider games when enabled, and open a game dashboard. Also confirm the simulated cricket badge, pause/resume, Ask MatchMind, and the API health endpoint. Public users do not have access to your laptop's Ollama model; deterministic verified-data features remain available.

This checkout has deployment configuration but is not published yet. A public URL requires your GitHub, Render, and Vercel accounts and authorization; no credentials or paid services are included.

## GitHub setup

After creating an empty repository in your GitHub account, run these commands from the project root (replace the URL with your repository URL):

```powershell
Set-Location -LiteralPath 'D:\vs code\MatchMind'
git init
git add .
git commit -m "Build MatchMind cricket companion prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/MatchMind.git
git push -u origin main
```

## Challenge submission (under 200 words)

Sports fans multitask and miss the moments that can change a match. Score apps report events, but often do not explain which ones deserve attention. MatchMind is an attention-aware cricket companion: it replays a historical match, weighs events against the chase situation, and raises WATCH NOW alerts only for major or critical moments, with a clear explanation of why they matter. Fans can catch up on missed overs, ask questions grounded in recorded match facts, and inspect player performance and clearly labelled prototype fantasy points. Its hybrid design keeps scores and calculations in deterministic Python rules; optional local Qwen3 via Ollama can select only from verified facts, while the API renders the answer. The demo is a clearly labelled historical replay, requires no paid APIs, and does not claim live coverage.

## Limitations and next steps

- Replace the synthetic fixture with a licensed/appropriately attributed Cricsheet data importer; verify its current terms before redistribution.
- Add historical labeled match data and evaluate a significance model against a held-out set before claiming ML accuracy.
- Add an innings-one scorecard and richer partnership/player bowling analysis.
- Keep any future local model optional; a hosted public demo uses deterministic responses and has no access to the developer's local Ollama.
- Use durable storage only if a future deployment requires it; free-tier SQLite storage can be ephemeral.
- Add licensed live data and full match-specific Ask MatchMind, catch-up, player comparisons, and validated alert models for sports that currently expose only glossary or limited schedule data.
