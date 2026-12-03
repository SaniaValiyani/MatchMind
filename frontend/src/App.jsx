import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Flame,
  MessageCircle,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";
const API = (path) => `${API_BASE}${path}`;
const teamInitials = (name) =>
  name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

async function request(path, options = {}) {
  const response = await fetch(API(path), {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${response.status})`);
  }
  return response.json();
}

function useMatchData() {
  const [match, setMatch] = useState(null);
  const [events, setEvents] = useState([]);
  const [players, setPlayers] = useState([]);
  const [scoring, setScoring] = useState(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [matchData, eventData, playerData] = await Promise.all([
        request("/api/match"),
        request("/api/events?limit=32"),
        request("/api/players"),
      ]);
      setMatch(matchData);
      setEvents(eventData.events);
      setPlayers(playerData.players);
      setScoring(playerData.scoring);
      setError("");
    } catch (problem) {
      setError(problem.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const base = API_BASE || window.location.origin;
    const socketUrl = `${base.replace(/^http/, "ws")}/ws/live`;
    let socket;
    const connectionTimer = window.setTimeout(() => {
      socket = new WebSocket(socketUrl);
      socket.onmessage = (message) => {
        try {
          const update = JSON.parse(message.data);
          if (update.match) setMatch(update.match);
          if (update.event) {
            setEvents((current) => [update.event, ...current].slice(0, 32));
            request("/api/players").then((result) => setPlayers(result.players)).catch(() => {});
          }
        } catch {
          setError("A live update could not be read. Reconnecting on refresh.");
        }
      };
      socket.onerror = () => setError("Live connection unavailable. Check that the API is running.");
    }, 0);
    return () => {
      window.clearTimeout(connectionTimer);
      socket?.close();
    };
  }, [refresh]);

  return { match, events, players, scoring, error, setError, refresh, setMatch, setEvents, setPlayers };
}

function Stat({ label, value, hint, icon: Icon, accent }) {
  return (
    <div className={`stat-card ${accent ? "stat-accent" : ""}`}>
      <div className="stat-label"><span>{label}</span>{Icon && <Icon size={15} />}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

function SeverityTag({ level }) {
  return <span className={`severity severity-${level?.toLowerCase() || "routine"}`}>{level || "Routine"}</span>;
}

function App() {
  const { match, events, players, scoring, error, setError, refresh, setMatch, setEvents, setPlayers } = useMatchData();
  const [catchup, setCatchup] = useState(null);
  const [catchupRange, setCatchupRange] = useState([12, 15]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [alert, setAlert] = useState(null);
  const [toast, setToast] = useState("");
  const lastAlertBall = useRef(0);
  const initialQuestion = "How many runs are needed to win?";

  useEffect(() => {
    if (!match) return;
    setCatchupRange((range) => [Math.min(range[0], Math.max(0, Number(match.overs.split(".")[0]) - 1)), Math.max(range[1], Math.min(20, Number(match.overs.split(".")[0])))]);
  }, [match?.overs]);

  useEffect(() => {
    const newest = events[0];
    if (!notificationsEnabled || !newest?.attention?.notify || newest.ball <= lastAlertBall.current) return;
    lastAlertBall.current = newest.ball;
    setAlert(newest);
  }, [events, notificationsEnabled]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const chartData = useMemo(
    () => [...events].reverse().map((event) => ({ over: event.over_label, runs: event.total })),
    [events],
  );
  const topBatter = [...players].sort((a, b) => b.runs - a.runs)[0];

  async function controlSimulation(paused) {
    setBusy(true);
    try {
      const updated = await request("/api/simulation/control", {
        method: "POST",
        body: JSON.stringify({ paused }),
      });
      setMatch(updated);
      setToast(paused ? "Simulation paused" : "Simulation resumed");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function stepBall() {
    setBusy(true);
    try {
      const result = await request("/api/simulation/step", { method: "POST", body: "{}" });
      setMatch(result.match);
      setEvents((current) => [result.event, ...current].slice(0, 32));
      const playerData = await request("/api/players");
      setPlayers(playerData.players);
      setToast(`Over ${result.event.over_label} · ${result.event.event_type === "run" ? `${result.event.runs} run(s)` : result.event.event_type}`);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function resetMatch() {
    setBusy(true);
    try {
      const updated = await request("/api/simulation/reset", { method: "POST", body: "{}" });
      setMatch(updated);
      lastAlertBall.current = updated.balls_bowled;
      await refresh();
      setToast("Demo reset to the 15.4-over starting point");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadCatchup() {
    setBusy(true);
    setCatchup(null);
    try {
      const result = await request("/api/catchup", {
        method: "POST",
        body: JSON.stringify({ from_over: Number(catchupRange[0]), to_over: Number(catchupRange[1]) }),
      });
      setCatchup(result);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function askAssistant(event) {
    event.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAnswer(null);
    try {
      setAnswer(await request("/api/assistant", {
        method: "POST",
        body: JSON.stringify({ question: question.trim() }),
      }));
      setQuestion("");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setAsking(false);
    }
  }

  if (!match && !error) {
    return <main className="loading-screen"><div className="brand-mark">M</div><p>Setting up your match centre…</p></main>;
  }

  if (!match) {
    return <main className="loading-screen"><div className="brand-mark">M</div><h1>MatchMind couldn’t connect</h1><p>{error}</p><button className="button button-primary" onClick={refresh}>Try again</button></main>;
  }

  const latestAlert = events.find((event) => event.attention?.notify);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="MatchMind home">
          <span className="brand-mark">M</span><span className="brand-copy">match<span>mind</span><small>NEVER MISS THE MOMENTS THAT MATTER</small></span>
        </a>
        <div className="header-right">
          <div className="demo-pill"><span className="pulse-dot" /> SIMULATED MATCH</div>
          <button className="icon-button" aria-label="Toggle WATCH NOW alerts" onClick={() => setNotificationsEnabled((value) => !value)}>
            {notificationsEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <div className="avatar">S</div>
        </div>
      </header>

      <main className="page-content">
        {error && <div className="error-banner"><CircleHelp size={17} /><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
        <section className="welcome-row">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> YOUR MATCH, IN THE MOMENTS THAT MATTER</div>
            <h1>Stay in the <span>moment.</span></h1>
            <p className="welcome-subtitle">A smarter way to follow the game while life happens.</p>
          </div>
          <div className="session-chip"><ShieldCheck size={15} /> Demo data · no live coverage</div>
        </section>

        <section className="match-hero">
          <div className="hero-topline">
            <span className="competition"><Trophy size={14} /> {match.title}</span>
            <span className="live-label"><span className="pulse-dot" /> {match.status}</span>
          </div>
          <div className="hero-main">
            <div className="team-block">
              <div className="team-crest crest-mumbai">{teamInitials(match.batting_team)}</div>
              <div className="team-name">{match.batting_team}<small>BATTING · INNINGS 2</small></div>
            </div>
            <div className="score-block">
              <div className="scoreline">{match.score}<span>/{match.wickets}</span></div>
              <div className="overs-label">{match.overs} <span>overs</span></div>
            </div>
            <div className="vs-divider"><span>VS</span></div>
            <div className="team-block team-away">
              <div className="team-name team-name-right">{match.bowling_team}<small>1ST INNINGS · {match.first_innings_score}</small></div>
              <div className="team-crest crest-chennai">{teamInitials(match.bowling_team)}</div>
            </div>
            <div className="target-callout"><span>TARGET</span><b>{match.target}</b><small>{match.venue}</small></div>
          </div>
          <div className="hero-footer">
            <div className="match-context"><span className="context-icon"><Target size={16} /></span><span><b>{match.runs_needed} runs</b> needed from <b>{match.balls_left} balls</b></span></div>
            <span className="required-rate">Required rate <b>{match.required_rate.toFixed(2)}</b> <small>runs / over</small></span>
            <div className="sim-controls">
              <button className="button button-quiet" onClick={stepBall} disabled={busy || match.completed}><Zap size={14} /> Next ball</button>
              <button className="button button-quiet" onClick={() => controlSimulation(!match.paused)} disabled={busy || match.completed}>
                {match.paused ? <Play size={14} /> : <Pause size={14} />}{match.paused ? "Resume" : "Pause"}
              </button>
              <button className="icon-button hero-reset" onClick={resetMatch} disabled={busy} aria-label="Reset demo"><RotateCcw size={14} /></button>
            </div>
          </div>
          <div className="overs-progress"><span style={{ width: `${(match.balls_bowled / (match.overs_limit * 6)) * 100}%` }} /></div>
        </section>

        <section className="stats-grid">
          <Stat label="Current run rate" value={match.current_run_rate.toFixed(2)} hint="Runs per over" icon={Activity} />
          <Stat label="Required rate" value={match.required_rate.toFixed(2)} hint={`${match.runs_needed} to win`} icon={Target} accent />
          <Stat label="Current stand" value={`${match.partnership_runs}`} hint="runs since last wicket" icon={Flame} />
          <Stat label="Top batter" value={topBatter?.name?.split(" ")[0] || "—"} hint={topBatter ? `${topBatter.runs} runs · SR ${topBatter.strike_rate}` : "No runs yet"} icon={Trophy} />
        </section>

        <div className="content-grid">
          <div className="main-column">
            <section className="panel timeline-panel">
              <div className="panel-heading">
                <div><div className="panel-kicker">THE PULSE OF THE GAME</div><h2>Match timeline <span className="live-mini">{match.completed ? "FINAL" : <><span className="pulse-dot" /> LIVE</>}</span></h2></div>
                <button className="text-button" onClick={() => setEvents((current) => [...current].reverse())}>Recent first <ChevronDown size={14} /></button>
              </div>
              {chartData.length > 1 && <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={108}>
                  <AreaChart data={chartData}>
                    <defs><linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b9f46b" stopOpacity={0.25} /><stop offset="100%" stopColor="#b9f46b" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#1c2b27" vertical={false} />
                    <XAxis dataKey="over" tick={{ fill: "#71827a", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <Tooltip contentStyle={{ background: "#111e1b", border: "1px solid #293a33", borderRadius: 9, color: "#eaf1e9" }} labelStyle={{ color: "#9daa9f" }} />
                    <Area type="monotone" dataKey="runs" stroke="#b9f46b" strokeWidth={2} fill="url(#scoreGlow)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>}
              <div className="event-list">
                {events.slice(0, 8).map((event) => (
                  <div className="event-row" key={event.ball}>
                    <div className={`event-marker marker-${event.event_type}`}>{event.event_type === "wicket" ? "W" : event.event_type === "six" ? "6" : event.event_type === "four" ? "4" : event.runs}</div>
                    <div className="event-details"><div className="event-title">{event.event_type === "wicket" ? `${event.batter} dismissed` : event.event_type === "six" ? `${event.batter} launches a six` : event.event_type === "four" ? `${event.batter} finds the rope` : `${event.runs} run${event.runs === 1 ? "" : "s"} · ${event.batter}`}</div><div className="event-subtitle">Over {event.over_label} <span>·</span> {event.total}/{event.wickets}</div></div>
                    <SeverityTag level={event.attention?.level} />
                  </div>
                ))}
                {!events.length && <div className="empty-state">Ball-by-ball events will appear here as the simulation advances.</div>}
              </div>
            </section>

            <section className="panel catchup-panel">
              <div className="panel-heading">
                <div><div className="panel-kicker">REJOIN WITHOUT REWINDING</div><h2><Clock3 size={20} /> Catch me up</h2></div>
                <span className="ai-chip"><Sparkles size={13} /> Grounded summary</span>
              </div>
              <p className="panel-description">Pick the overs you missed. We’ll recap the actual events and how the chase shifted.</p>
              <div className="range-controls">
                <label>From over <select value={catchupRange[0]} onChange={(e) => setCatchupRange([Number(e.target.value), catchupRange[1]])}>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
                <span className="range-dash">→</span>
                <label>To over <select value={catchupRange[1]} onChange={(e) => setCatchupRange([catchupRange[0], Number(e.target.value)])}>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
                <button className="button button-primary" disabled={busy || catchupRange[1] <= catchupRange[0]} onClick={loadCatchup}>Catch me up <ArrowUpRight size={15} /></button>
              </div>
              {catchup && <div className="catchup-result"><div className="result-icon"><Sparkles size={17} /></div><div><h3>{catchup.headline}</h3><p>{catchup.situation_change}</p>{catchup.key_moments.length > 0 && <ul>{catchup.key_moments.map((moment, index) => <li key={index}>{moment}</li>)}</ul>}<span className="fact-note"><Check size={13} /> Based on {catchup.verified_facts.deliveries} recorded demo deliveries · {catchup.boundaries} boundaries</span></div></div>}
            </section>
          </div>

          <aside className="side-column">
            <section className="watch-card">
              <div className="watch-orbit orbit-one" /><div className="watch-orbit orbit-two" />
              <div className="watch-header"><div className="watch-icon"><Radio size={18} /></div><span className="watch-label">ATTENTION INTELLIGENCE</span><Bell size={16} className="watch-bell" /></div>
              <div className="watch-title">WATCH <span>NOW</span></div>
              <p className="watch-subtitle">Only the moments worth coming back for.</p>
              {latestAlert ? <div className="watch-moment"><div className="moment-top"><SeverityTag level={latestAlert.attention.level} /><span>OVER {latestAlert.over_label}</span></div><h3>{latestAlert.event_type === "wicket" ? "A wicket changes everything." : latestAlert.event_type === "six" ? "That one clears the ropes." : "A moment that matters."}</h3><p>{latestAlert.attention.reason}</p>              <div className="moment-score">{latestAlert.total}/{latestAlert.wickets}<span> · {latestAlert.attention.runs_needed} still needed at this moment</span></div></div> : <div className="watch-empty"><div className="empty-watch-icon"><Bell size={20} /></div><p>We’re watching the game for you.</p><span>Major and critical moments will land here.</span></div>}
              <div className="watch-footer"><span><span className="green-dot" /> {notificationsEnabled ? "Alerts are on" : "Alerts are muted"}</span><button className="text-button watch-toggle" onClick={() => setNotificationsEnabled((value) => !value)}>{notificationsEnabled ? "Mute" : "Unmute"}</button></div>
            </section>

            <section className="panel assistant-panel">
              <div className="panel-heading assistant-heading"><div><div className="panel-kicker">MATCHMIND ASSISTANT</div><h2><MessageCircle size={19} /> Ask about the match</h2></div><span className="online-indicator">GROUNDED</span></div>
              <div className="assistant-intro"><div className="assistant-avatar"><Sparkles size={17} /></div><p>Answers are calculated from this match’s recorded demo data—not guessed.</p></div>
              {answer && <div className="answer-card"><p>{answer.answer}</p><span><ShieldCheck size={12} /> Verified demo facts · {answer.mode}</span>{answer.ai_warning && <small className="ai-warning">{answer.ai_warning}</small>}</div>}
              <form className="ask-form" onSubmit={askAssistant}><input aria-label="Ask about the match" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question about this match…" /><button type="submit" disabled={asking || !question.trim()} aria-label="Send question">{asking ? <span className="loader" /> : <Send size={16} />}</button></form>
              <button className="suggestion" onClick={() => { setQuestion(initialQuestion); }}><span>Suggested</span> {initialQuestion} <ArrowDownRight size={13} /></button>
            </section>

            <section className="panel player-panel">
              <div className="panel-heading"><div><div className="panel-kicker">THE DIFFERENCE MAKERS</div><h2><Trophy size={19} /> Player impact</h2></div><span className="tiny-label">BATTERS</span></div>
              <div className="player-table-head"><span>PLAYER</span><span>R · B</span><span>SR</span><span>FPTS</span></div>
              <div className="player-list">{players.slice(0, 5).map((player, index) => <div className="player-row" key={player.name}><div className="player-name-cell"><span className={`player-rank ${index === 0 ? "rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span><span>{player.name}<small>{player.role}</small></span></div><span className="player-runs">{player.runs}<small> · {player.balls}</small></span><span className="player-sr">{player.strike_rate}</span><span className="player-points">{player.fantasy_points}</span></div>)}</div>
              {scoring && <div className="fantasy-note"><CircleHelp size={13} /> Prototype estimate · batting only, not official Dream11</div>}
            </section>
          </aside>
        </div>

        <footer className="site-footer"><span>© 2026 MatchMind</span><span><span className="green-dot" /> Simulated match · no real-time data</span><span>Built for fans who can’t watch every ball.</span></footer>
      </main>
      {alert && <div className="toast-alert" role="status"><div className="toast-alert-icon"><Bell size={17} /></div><div><span className="toast-eyebrow">WATCH NOW · {alert.attention.level.toUpperCase()}</span><strong>{alert.attention.reason}</strong><small>Over {alert.over_label} · simulated event</small></div><button onClick={() => setAlert(null)} aria-label="Dismiss alert">×</button></div>}
      {toast && <div className="toast-message" role="status">{toast}</div>}
    </div>
  );
}

export default App;
