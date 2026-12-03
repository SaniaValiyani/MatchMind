# MatchMind — Never miss the moments that matter

MatchMind is an attention-aware cricket companion prototype. It replays a real historical T20 chase from Cricsheet through a clearly labelled simulation, so the core experience works without paid sports feeds, cloud AI, or a laptop-hosted model.

> **Demo notice:** Match progression and commentary are simulated using historical Cricsheet ball-by-ball data. The fixture is a replay, not live cricket coverage. Fantasy points are illustrative calculations, not official Dream11 scores.

## What works

- **WATCH NOW alerts:** Contextual, explainable Routine / Interesting / Major / Critical classifications. Routine balls stay in the timeline; only Major and Critical moments trigger alerts.
- **Live match centre:** A WebSocket advances the simulated replay, with pause, resume, reset, and manual next-ball controls.
- **Catch-up:** Select overs and get a summary calculated from recorded deliveries, including the score change and key moments.
- **Match assistant:** Answers use verified values from the local match data. Optional Ollama/Qwen3 can select from a whitelist of fact IDs; the server—not the model—renders the answer.
- **Player and fantasy analysis:** Batter runs, balls, strike rate, and transparent prototype batting points.
- **SQLite:** Cricsheet deliveries and simulation state persist locally and reset to a seeded starting point with the reset control.
- **Responsive interface:** Built with React, Vite, CSS, Lucide icons, and Recharts.

## Architecture

```text
frontend/  React + Vite single-page app
    │ REST + WebSocket
backend/   FastAPI API, contextual event rules, optional Ollama fact selection
    │
SQLite     deterministic simulated delivery feed and simulation cursor
```

The event classifier is deliberately transparent and rule-based: it considers wickets, boundaries, score milestones, partnership milestones, wickets in hand, runs required, balls remaining, and required run rate. This prototype does not train a statistical model; its current significance model is an explainable cricket-rules baseline. A held-out Cricsheet evaluation set and a validated ML model are follow-up work.

### Cricket data attribution

The included [Cricsheet match fixture](./backend/data/1473511.json) is match 1473511: the 2025 Indian Premier League final, Royal Challengers Bengaluru vs Punjab Kings (3 June 2025). The original ball-by-ball database is provided by [Cricsheet](https://cricsheet.org/), under the [Open Data Commons Attribution License (ODC-By) 1.0](https://opendatacommons.org/licenses/by/1-0/). The accompanying [license text](./backend/data/LICENSE.txt) is retained with the fixture. The app creates simulated commentary from those historical deliveries; it does not represent live coverage.

The app does not fetch or monitor audio. A future audio feature must require explicit consent and respect DRM, platform terms, and access controls.

## Requirements

- Windows PowerShell
- Python 3.11 (a project-local `.venv` is recommended)
- Node.js and npm
- Git
- Optional local AI: Ollama and `qwen3:4b`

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
& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --app-dir '.\backend' --reload --host 127.0.0.1 --port 8000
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
& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --app-dir '.\backend' --reload --host 127.0.0.1 --port 8000
```

Ollama must remain running locally. The model can only select precomputed fact IDs; the API validates those IDs and constructs the factual answer. If the model is unavailable, the API reports a warning and returns the verified deterministic answer.

## API overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/match` | Current score and chase context |
| GET | `/api/events?limit=30` | Recent ball-by-ball events and attention labels |
| GET | `/api/players` | Player stats and prototype fantasy points |
| GET | `/api/ai/status` | Local AI configuration |
| POST | `/api/catchup` | Summarize a selected over range |
| POST | `/api/assistant` | Ask a match question grounded in local facts |
| POST | `/api/simulation/control` | Pause/resume (`{"paused": true}`) |
| POST | `/api/simulation/step` | Advance one ball |
| POST | `/api/simulation/reset` | Reset to the demo starting point |
| WS | `/ws/live` | Live simulated score and event updates |

## Deploy a public demo (free tiers; account required)

The included [render.yaml](./render.yaml) and [frontend/vercel.json](./frontend/vercel.json) are deployment starting points. Create the GitHub repository first, push this source, then:

1. **Render:** Create a new Blueprint from the GitHub repository. The API health check is `/api/health`. Free services can sleep and cold-start. The free filesystem is temporary, so the SQLite simulation may reset on restart; do not treat it as durable storage.
2. **Vercel:** Import the same repository and set the project root directory to `frontend`. Add `VITE_API_BASE_URL` as the deployed Render API URL (for example `https://your-matchmind-api.onrender.com`), then deploy. Redeploy after changing that environment variable.
3. **Verify:** Open the Vercel URL, confirm the simulated badge is visible, pause/resume the game, ask a question, and check the API health endpoint. Public users do not have access to your laptop's Ollama model; the deterministic verified-data features remain available.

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
