import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Eye,
  Flame,
  Home,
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
import PlayerAnalysis from "./PlayerAnalysis.jsx";
import SportsWorkbench from "./SportsWorkbench.jsx";

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";
const API = (path) => `${API_BASE}${path}`;
const teamInitials = (name) =>
  name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

const NAV_ITEMS = [
  { id: "home", label: "Home", icon: Home, description: "Your MatchMind overview" },
  { id: "cricket", label: "Cricket", icon: Trophy, description: "Historical ball-by-ball replay" },
  { id: "football", label: "Football", icon: Activity, description: "On-demand match dashboards" },
  { id: "basketball", label: "Basketball", icon: CircleHelp, description: "NBA games and player stats" },
  { id: "tennis", label: "Tennis", icon: Activity, description: "Rules and match terminology" },
  { id: "formula1", label: "Formula 1", icon: Zap, description: "Permission-gated historical sessions" },
  { id: "badminton", label: "Badminton", icon: Activity, description: "Rules and match terminology" },
  { id: "kabaddi", label: "Kabaddi", icon: ShieldCheck, description: "Raid strategy and match terminology" },
];

function readPageFromHash() {
  const page = window.location.hash.replace(/^#\/?/, "");
  return NAV_ITEMS.some((item) => item.id === page) ? page : "home";
}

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

function HomePage({ match }) {
  return (
    <>
      <section className="welcome-row home-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR SPORTS, ALL IN ONE PLACE</div>
          <h1>Welcome to <span>MatchMind.</span></h1>
          <p className="welcome-subtitle">Choose a sport to open its own dashboard and match tools.</p>
        </div>
        <div className="session-chip"><ShieldCheck size={15} /> Demo data · no live cricket feed</div>
      </section>

      <section className="home-feature panel">
        <div>
          <span className="panel-kicker">FEATURED DEMO</span>
          <h2>{match.title}</h2>
          <p>Follow the historical cricket replay, its ball-by-ball timeline, player analysis, and catch-up summaries.</p>
          <a className="button button-primary" href="#/cricket">Open cricket dashboard <ArrowUpRight size={15} /></a>
        </div>
        <div className="home-feature-score">
          <span>{match.batting_team}</span>
          <strong>{match.score}<small>/{match.wickets}</small></strong>
          <span>{match.overs} overs · target {match.target}</span>
        </div>
      </section>

      <section className="home-sports">
        <div className="home-section-heading">
          <div><span className="panel-kicker">SPORTS</span><h2>Choose your dashboard</h2></div>
          <span className="tiny-label">{NAV_ITEMS.filter((item) => item.id !== "home").length} SPORT PAGES</span>
        </div>
        <div className="sport-card-grid">
          {NAV_ITEMS.filter((item) => item.id !== "home").map((item) => {
            const Icon = item.icon;
            return (
              <a className="sport-card panel" href={`#/${item.id}`} key={item.id}>
                <span className="sport-card-icon"><Icon size={18} /></span>
                <span className="sport-card-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                <ArrowUpRight size={15} className="sport-card-arrow" />
              </a>
            );
          })}
        </div>
      </section>
    </>
  );
}

function LiveCommentary({ event, paused, completed }) {
  const [glossary, setGlossary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const narration = useMemo(() => {
    if (!event) return "";
    const batter = event.player_out || event.batter || "The batter";
    const score = `${event.total}/${event.wickets}`;
    if (event.event_type === "wicket") {
      return `${batter} is out in over ${event.over_label}. The batting side is now ${score}.`;
    }
    if (event.event_type === "six") {
      return `${event.batter} hits a six in over ${event.over_label}, moving the score to ${score}.`;
    }
    if (event.event_type === "four") {
      return `${event.batter} finds the boundary for four in over ${event.over_label}; the score is ${score}.`;
    }
    if (event.runs === 0 && event.legal) {
      return `${event.batter} plays a dot ball in over ${event.over_label}. The score remains ${score}.`;
    }
    return `${event.batter} adds ${event.runs} run${event.runs === 1 ? "" : "s"} in over ${event.over_label}; the score is ${score}.`;
  }, [event]);

  useEffect(() => {
    if (!event || !narration) return undefined;
    let active = true;
    setGlossary(null);
    setLoading(true);
    setError("");
    request("/api/commentary/explain", {
      method: "POST",
      body: JSON.stringify({
        sport: "cricket",
        text: narration,
        level: "beginner",
        use_ai: false,
      }),
    })
      .then((result) => {
        if (active) setGlossary(result);
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [event?.ball, narration]);

  if (!event) return null;
  return (
    <section className="live-commentary" aria-live="polite">
      <div className="live-commentary-heading">
        <span className="panel-kicker">AUTOMATIC COMMENTARY · OVER {event.over_label}</span>
        <span className="tiny-label">{paused ? "REPLAY PAUSED" : completed ? "REPLAY COMPLETE" : "AUTO-ADVANCING · ~8 SEC"}</span>
      </div>
      <p>{narration}</p>
      <div className="live-jargon">
        {loading && <small>Finding glossary meanings…</small>}
        {error && <small className="sports-error" role="alert">{error}</small>}
        {glossary?.explanations?.length > 0
          ? glossary.explanations.map((item) => (
            <div key={item.term}><b>{item.term}</b><span>{item.explanation}</span></div>
          ))
          : glossary && <small>{glossary.unknown_terms_notice}</small>}
      </div>
    </section>
  );
}

function App() {
  const { match, events, players, scoring, error, setError, refresh, setMatch, setEvents, setPlayers } = useMatchData();
  const [page, setPage] = useState(readPageFromHash);
  const [resumeOnCricketOpen, setResumeOnCricketOpen] = useState(() => readPageFromHash() === "cricket");
  const [catchup, setCatchup] = useState(null);
  const [catchupRange, setCatchupRange] = useState([12, 15]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState(
    () => typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );
  const [desktopAlertsEnabled, setDesktopAlertsEnabled] = useState(
    () => typeof Notification !== "undefined"
      && Notification.permission === "granted"
      && localStorage.getItem("matchmind-browser-alerts") !== "false",
  );
  const [notificationRegistration, setNotificationRegistration] = useState(null);
  const [eyeComfort, setEyeComfort] = useState(
    () => localStorage.getItem("matchmind-eye-comfort") !== "false",
  );
  const [alert, setAlert] = useState(null);
  const [toast, setToast] = useState("");
  const lastAlertBall = useRef(null);
  const initialQuestion = "How many runs are needed to win?";

  useEffect(() => {
    const syncPage = () => {
      const nextPage = readPageFromHash();
      setPage(nextPage);
      setResumeOnCricketOpen(nextPage === "cricket");
      if (nextPage !== "cricket") setAlert(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  useEffect(() => {
    if (!resumeOnCricketOpen || !match) return;
    setResumeOnCricketOpen(false);
    if (!match.paused || match.completed) return;
    request("/api/simulation/control", {
      method: "POST",
      body: JSON.stringify({ paused: false }),
    })
      .then(setMatch)
      .catch((problem) => setError(`Could not resume the cricket replay: ${problem.message}`));
  }, [match, resumeOnCricketOpen, setError, setMatch]);

  useEffect(() => {
    document.documentElement.dataset.eyeComfort = eyeComfort ? "on" : "off";
    localStorage.setItem("matchmind-eye-comfort", String(eyeComfort));
  }, [eyeComfort]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    let active = true;
    navigator.serviceWorker.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        if (active) setNotificationRegistration(registration);
      })
      .catch((problem) => {
        if (active) setError(`Background alert setup failed: ${problem.message}`);
      });
    return () => { active = false; };
  }, [setError]);

  useEffect(() => {
    const syncPermission = () => {
      const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
      setNotificationPermission(permission);
      if (permission !== "granted") {
        setDesktopAlertsEnabled(false);
        localStorage.setItem("matchmind-browser-alerts", "false");
      }
    };
    window.addEventListener("focus", syncPermission);
    document.addEventListener("visibilitychange", syncPermission);
    return () => {
      window.removeEventListener("focus", syncPermission);
      document.removeEventListener("visibilitychange", syncPermission);
    };
  }, []);

  useEffect(() => {
    if (!match) return;
    setCatchupRange((range) => [Math.min(range[0], Math.max(0, Number(match.overs.split(".")[0]) - 1)), Math.max(range[1], Math.min(20, Number(match.overs.split(".")[0])))]);
  }, [match?.overs]);

  useEffect(() => {
    if (page !== "cricket") return;
    const newest = events[0];
    if (!newest) return;
    if (lastAlertBall.current === null) {
      lastAlertBall.current = newest.ball;
      return;
    }
    if (newest.ball <= lastAlertBall.current) return;
    lastAlertBall.current = newest.ball;
    if (!newest.attention?.notify) return;
    if (!notificationsEnabled) return;
    setAlert(newest);
    if (document.visibilityState === "hidden") void showBrowserAlert(newest);
  }, [desktopAlertsEnabled, events, notificationPermission, notificationRegistration, notificationsEnabled, page, setError]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const handleWorkerMessage = (message) => {
      if (message.data?.type === "MATCHMIND_OPEN_WATCH_NOW") {
        document.getElementById("watch-now")?.scrollIntoView({ behavior: "smooth" });
      }
    };
    navigator.serviceWorker.addEventListener("message", handleWorkerMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleWorkerMessage);
  }, []);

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

  async function showBrowserAlert(event) {
    if (!desktopAlertsEnabled || notificationPermission !== "granted") return;
    const title = `WATCH NOW · ${event.attention.level}`;
    const body = `${event.attention.reason} ${event.strategy?.notification_summary || ""}`.trim();
    const options = { body, tag: `matchmind-${event.ball}`, renotify: false, requireInteraction: true };
    try {
      if ("serviceWorker" in navigator) {
        const registration = notificationRegistration || await navigator.serviceWorker.ready;
        await registration.showNotification(title, options);
      } else {
        const notification = new Notification(title, options);
        notification.onclick = () => {
          window.focus();
          document.getElementById("watch-now")?.scrollIntoView({ behavior: "smooth" });
          notification.close();
        };
      }
    } catch (problem) {
      setError(`Could not show a browser notification: ${problem.message}`);
    }
  }

  async function toggleDesktopAlerts() {
    if (desktopAlertsEnabled) {
      localStorage.setItem("matchmind-browser-alerts", "false");
      setDesktopAlertsEnabled(false);
      setToast("Browser alerts turned off");
      return;
    }
    if (typeof Notification === "undefined") {
      setToast("This browser does not support desktop notifications");
      return;
    }
    if (Notification.permission === "denied") {
      setNotificationPermission("denied");
      setToast("Notifications are blocked. Allow them in this site's browser settings, then retry.");
      return;
    }
    let permission;
    try {
      permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    } catch (problem) {
      setError(`Could not request browser notification permission: ${problem.message}`);
      return;
    }
    setNotificationPermission(permission);
    if (permission !== "granted") {
      setDesktopAlertsEnabled(false);
      setToast(permission === "denied"
        ? "Notifications are blocked. Allow them in this site's browser settings."
        : "Allow notifications when your browser asks.");
      return;
    }
    if ("serviceWorker" in navigator) {
      try {
        const registration = notificationRegistration || await navigator.serviceWorker.ready;
        setNotificationRegistration(registration);
      } catch (problem) {
        setError(`Could not prepare background alerts: ${problem.message}`);
        return;
      }
    }
    localStorage.setItem("matchmind-browser-alerts", "true");
    setDesktopAlertsEnabled(true);
    setToast("Browser alerts enabled. Keep MatchMind open in a tab.");
  }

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
      lastAlertBall.current = updated.delivery_number;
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
  const activeNavigationItem = NAV_ITEMS.find((item) => item.id === page);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#/home" aria-label="MatchMind home">
          <span className="brand-mark">M</span><span className="brand-copy">match<span>mind</span><small>NEVER MISS THE MOMENTS THAT MATTER</small></span>
        </a>
        <div className="header-right">
          <div className="demo-pill"><span className="pulse-dot" /> {page === "cricket" ? "CRICKET REPLAY" : page === "home" ? "MATCHMIND HOME" : "SPORT DASHBOARD"}</div>
          <button
            className="header-action"
            aria-label={desktopAlertsEnabled ? "Turn off browser alerts" : notificationPermission === "denied" ? "Fix browser alert permission" : "Enable browser alerts"}
            title={notificationPermission === "denied" ? "Allow notifications in this site's browser settings" : "Show WATCH NOW alerts while MatchMind is in another tab"}
            aria-pressed={desktopAlertsEnabled}
            onClick={toggleDesktopAlerts}
          >
            {desktopAlertsEnabled ? <BellRing size={16} /> : <Bell size={16} />}
            <span>{desktopAlertsEnabled ? "Alerts enabled" : notificationPermission === "denied" ? "Fix alerts" : "Enable alerts"}</span>
          </button>
          <button
            className="header-action comfort-toggle"
            aria-label={eyeComfort ? "Turn off eye comfort view" : "Turn on eye comfort view"}
            aria-pressed={eyeComfort}
            onClick={() => setEyeComfort((current) => !current)}
          >
            <Eye size={16} /><span>{eyeComfort ? "Soft view" : "Comfort view"}</span>
          </button>
          <div className="avatar">S</div>
        </div>
      </header>

      <div className="app-layout">
        <aside className="sport-sidebar" aria-label="Main navigation">
          <div className="sidebar-heading">YOUR DASHBOARDS</div>
          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  className={`sidebar-link ${page === item.id ? "sidebar-link-active" : ""}`}
                  href={`#/${item.id}`}
                  key={item.id}
                  aria-current={page === item.id ? "page" : undefined}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
          <div className="sidebar-note">Demo and historical sports data are clearly labelled.</div>
        </aside>

        <main className="page-content">
        {error && <div className="error-banner"><CircleHelp size={17} /><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
        {page === "home" && <HomePage match={match} />}
        {page !== "home" && page !== "cricket" && (
          <>
            <section className="welcome-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-line" /> MATCHMIND SPORT PAGE</div>
                <h1>{activeNavigationItem?.label} <span>dashboard.</span></h1>
                <p className="welcome-subtitle">{activeNavigationItem?.description}. Explore match tools and sport-specific insights below.</p>
              </div>
              <div className="session-chip"><ShieldCheck size={15} /> SPORT-SPECIFIC TOOLS</div>
            </section>
            <SportsWorkbench currentBall={match.delivery_number} sport={page} />
          </>
        )}
        {page === "cricket" && <>
        <section className="welcome-row">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> CRICKET MATCH CENTRE</div>
            <h1>Stay in the <span>moment.</span></h1>
            <p className="welcome-subtitle">Follow every delivery, player contribution, and change in the chase.</p>
          </div>
          <div className="session-chip"><ShieldCheck size={15} /> Demo data · no live coverage</div>
        </section>

        <section className="match-hero">
          <div className="hero-topline">
            <span className="competition"><Trophy size={14} /> {match.title}</span>
            <span className="live-label">{!match.paused && !match.completed && <span className="pulse-dot" />} {match.paused ? "REPLAY PAUSED" : match.completed ? "REPLAY COMPLETE" : "SIMULATED REPLAY"}</span>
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
                <div><div className="panel-kicker">THE PULSE OF THE GAME</div><h2>Match timeline <span className="live-mini">{match.completed ? "FINAL" : match.paused ? "PAUSED" : "REPLAY"}</span></h2></div>
                <button className="text-button" onClick={() => setEvents((current) => [...current].reverse())}>Recent first <ChevronDown size={14} /></button>
              </div>
              <LiveCommentary event={events[0]} paused={match.paused} completed={match.completed} />
              {chartData.length > 1 && <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={108}>
                  <AreaChart data={chartData}>
                    <defs><linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ee684c" stopOpacity={0.24} /><stop offset="100%" stopColor="#ee684c" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#e4e5e9" vertical={false} />
                    <XAxis dataKey="over" tick={{ fill: "#7a8291", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <Tooltip contentStyle={{ background: "#fffdfa", border: "1px solid #e4e5e9", borderRadius: 9, color: "#20283a" }} labelStyle={{ color: "#667085" }} />
                    <Area type="monotone" dataKey="runs" stroke="#ee684c" strokeWidth={2.5} fill="url(#scoreGlow)" />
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

            <section className="panel player-panel">
              <div className="panel-heading"><div><div className="panel-kicker">PICK YOUR LINEUP</div><h2><Trophy size={19} /> Fantasy lineup</h2></div><span className="tiny-label">BATTERS</span></div>
              <div className="player-table-head"><span>PLAYER</span><span>R · B</span><span>SR</span><span>EST. PTS</span></div>
              <div className="player-list">{players.slice(0, 5).map((player, index) => <div className="player-row" key={player.name}><div className="player-name-cell"><span className={`player-rank ${index === 0 ? "rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span><span>{player.name}<small>{player.role}</small></span></div><span className="player-runs">{player.runs}<small> · {player.balls}</small></span><span className="player-sr">{player.strike_rate}</span><span className="player-points">{player.fantasy_points}</span></div>)}</div>
              {scoring && <div className="fantasy-note"><CircleHelp size={13} /> Estimated points · demo batting rules; platform scoring varies</div>}
            </section>
            <PlayerAnalysis currentBall={match.delivery_number} />
          </div>

          <aside className="side-column">
            <section className="watch-card" id="watch-now">
              <div className="watch-orbit orbit-one" /><div className="watch-orbit orbit-two" />
              <div className="watch-header"><div className="watch-icon"><Radio size={18} /></div><span className="watch-label">ATTENTION INTELLIGENCE</span><Bell size={16} className="watch-bell" /></div>
              <div className="watch-title">WATCH <span>NOW</span></div>
              <p className="watch-subtitle">Only the moments worth coming back for.</p>
              {latestAlert ? <div className="watch-moment"><div className="moment-top"><SeverityTag level={latestAlert.attention.level} /><span>OVER {latestAlert.over_label}</span></div><h3>{latestAlert.event_type === "wicket" ? "A wicket changes everything." : latestAlert.event_type === "six" ? "That one clears the ropes." : "A moment that matters."}</h3><p>{latestAlert.attention.reason}</p><div className="moment-score">{latestAlert.total}/{latestAlert.wickets}<span> · {latestAlert.attention.runs_needed} still needed at this moment</span></div></div> : <div className="watch-empty"><div className="empty-watch-icon"><Bell size={20} /></div><p>We’re watching the game for you.</p><span>Major and critical moments will land here.</span></div>}
              <div className="watch-footer"><span><span className="status-dot" /> {notificationsEnabled ? (desktopAlertsEnabled ? "Browser alerts enabled" : "In-app alerts only") : "All alerts muted"}</span><button className="text-button watch-toggle" onClick={() => setNotificationsEnabled((value) => !value)}>{notificationsEnabled ? "Mute" : "Unmute"}</button></div>
              {!desktopAlertsEnabled && notificationsEnabled && <p className="notification-hint" aria-live="polite">{notificationPermission === "denied" ? "Notifications are blocked for this site. Allow them in browser site settings, then enable alerts above." : notificationPermission === "unsupported" ? "This browser does not support desktop notifications." : "Enable alerts above and allow permission to get WATCH NOW pop-ups in another tab. Keep MatchMind open."}</p>}
            </section>

            <section className="panel catchup-panel">
              <div className="panel-heading">
                <div><div className="panel-kicker">REJOIN WITHOUT REWINDING</div><h2><Clock3 size={20} /> Catch me up</h2></div>
                <button
                  className="ai-chip"
                  type="button"
                  disabled={busy || catchupRange[1] <= catchupRange[0]}
                  aria-label="Generate grounded summary for the selected overs"
                  title="Generate a summary for the selected overs"
                  onClick={loadCatchup}
                >
                  <Sparkles size={13} /> {busy ? "Building summary…" : "Grounded summary"}
                </button>
              </div>
              <p className="panel-description">Pick the overs you missed. We’ll recap the actual events and how the chase shifted.</p>
              <div className="range-controls">
                <label>From over <select value={catchupRange[0]} onChange={(e) => setCatchupRange([Number(e.target.value), catchupRange[1]])}>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
                <span className="range-dash">→</span>
                <label>To over <select value={catchupRange[1]} onChange={(e) => setCatchupRange([catchupRange[0], Number(e.target.value)])}>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
                <button className="button button-primary" disabled={busy || catchupRange[1] <= catchupRange[0]} onClick={loadCatchup}>{busy ? "Building…" : "Catch me up"} <ArrowUpRight size={15} /></button>
              </div>
              {catchup && <div className="catchup-result"><div className="result-icon"><Sparkles size={17} /></div><div><h3>{catchup.headline}</h3><p>{catchup.situation_change}</p><div className="ai-summary"><strong>MATCH READ · {catchup.ai_mode}</strong><p>{catchup.ai_summary}</p>{catchup.ai_warning && <small>{catchup.ai_warning}</small>}</div>{catchup.key_moments.length > 0 && <ul>{catchup.key_moments.map((moment, index) => <li key={index}>{moment}</li>)}</ul>}<span className="fact-note"><Check size={13} /> Based on {catchup.verified_facts.deliveries} recorded deliveries · {catchup.boundaries} boundaries</span></div></div>}
            </section>

            <section className="panel strategy-panel">
              <div className="panel-heading">
                <div><div className="panel-kicker">TACTICAL READ</div><h2><Target size={19} /> Why the field might shift</h2></div>
                <span className="scenario-label">SUGGESTED</span>
              </div>
              <div className="strategy-copy">
                <h3>{match.strategy.title}</h3>
                <p>{match.strategy.explanation}</p>
                <div className="strategy-lenses">
                  <div><strong>Against spin</strong><p>{match.strategy.spin_lens}</p></div>
                  <div><strong>Against pace</strong><p>{match.strategy.pace_lens}</p></div>
                </div>
                <small>{match.strategy.notice}</small>
              </div>
            </section>

            <section className="panel assistant-panel">
              <div className="panel-heading assistant-heading"><div><div className="panel-kicker">MATCHMIND ASSISTANT</div><h2><MessageCircle size={19} /> Ask about the match</h2></div><span className="online-indicator">GROUNDED</span></div>
              <div className="assistant-intro"><div className="assistant-avatar"><Sparkles size={17} /></div><p>Answers are calculated from this match’s recorded demo data—not guessed.</p></div>
              {answer && <div className="answer-card"><p>{answer.answer}</p><span><ShieldCheck size={12} /> Verified demo facts · {answer.mode}</span>{answer.ai_warning && <small className="ai-warning">{answer.ai_warning}</small>}</div>}
              <form className="ask-form" onSubmit={askAssistant}><input aria-label="Ask about the match" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question about this match…" /><button type="submit" disabled={asking || !question.trim()} aria-label="Send question">{asking ? <span className="loader" /> : <Send size={16} />}</button></form>
              <button className="suggestion" onClick={() => { setQuestion(initialQuestion); }}><span>Suggested</span> {initialQuestion} <ArrowDownRight size={13} /></button>
            </section>

          </aside>
        </div>
        <SportsWorkbench currentBall={match.delivery_number} sport="cricket" />
        </>}

        <footer className="site-footer">
          <span>© 2026 MatchMind</span>
          <span><span className="status-dot" /> {page === "cricket" || page === "home" ? "Historical cricket replay · no live coverage" : "Sport dashboard · match data"}</span>
          <span>Built for fans who can’t watch every ball.</span>
        </footer>
      </main>
      </div>
      {alert && <div className="toast-alert" role="status"><div className="toast-alert-icon"><Bell size={17} /></div><div><span className="toast-eyebrow">WATCH NOW · {alert.attention.level.toUpperCase()}</span><strong>{alert.attention.reason}</strong><small>{alert.strategy?.notification_summary} · over {alert.over_label} · simulated event</small></div><button onClick={() => setAlert(null)} aria-label="Dismiss alert">×</button></div>}
      {toast && <div className="toast-message" role="status">{toast}</div>}
    </div>
  );
}

export default App;
