import { useEffect, useMemo, useRef, useState } from "react";
import SportRecords from "./SportRecords.jsx";
import {
  Activity,
  AudioLines,
  BookOpen,
  CircleHelp,
  Clock3,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";
const CURRENT_YEAR = new Date().getFullYear();

function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${response.status})`);
  }
  return response.json();
}

const DEMO_REPLAYS = {
  football: {
    teams: ["Harbor Athletic", "North City"],
    startScore: "0 - 0",
    events: [
      { period: "18′", score: "1 - 0", player: "Harbor #9", contribution: "1 goal", commentary: "Harbor #9 scores after the team's counter-press wins possession; Harbor Athletic lead 1–0." },
      { period: "52′", score: "1 - 1", player: "North #10", contribution: "1 goal", commentary: "North #10 finishes a set piece to equalise for North City." },
      { period: "81′", score: "2 - 1", player: "Harbor #8", contribution: "1 goal", commentary: "Harbor #8 scores late; Harbor Athletic move back in front, 2–1." },
    ],
  },
  basketball: {
    teams: ["Metro Comets", "Bay City Waves"],
    startScore: "0 - 0",
    events: [
      { period: "Q1 · 04:32", score: "3 - 0", player: "Comets #4", contribution: "3 points", commentary: "Comets #4 makes a three-pointer on a fast break to open the scoring." },
      { period: "Q2 · 06:10", score: "3 - 2", player: "Waves #11", contribution: "2 points · 1 assist", commentary: "Waves #11 finishes a fast break after a teammate's assist." },
      { period: "Q4 · 00:48", score: "5 - 4", player: "Comets #22", contribution: "2 points · 1 rebound", commentary: "Comets #22 scores in the final minute after securing the rebound." },
    ],
  },
  tennis: {
    teams: ["Avery Quinn", "Morgan Blake"],
    startScore: "Sets 0–0 · Games 0–0",
    events: [
      { period: "Set 1 · Game 1", score: "Sets 0–0 · Games 1–0", player: "Avery Quinn", contribution: "1 ace", commentary: "Avery Quinn serves an ace and holds the opening game." },
      { period: "Set 1 · Game 6", score: "Sets 0–0 · Games 3–3", player: "Morgan Blake", contribution: "1 break point converted", commentary: "Morgan Blake converts a break point to level the set at three games each." },
      { period: "Set 1 · Game 12", score: "Sets 1–0 · Games 7–5", player: "Avery Quinn", contribution: "1 set won", commentary: "Avery Quinn wins the deciding game after saving a set point and takes the first set, 7–5." },
    ],
  },
  formula1: {
    teams: ["Demo Car 7", "Demo Car 12"],
    startScore: "Lap 1 · positions P1 / P2",
    events: [
      { period: "Lap 4", score: "Positions P1 / P2", player: "Driver 12", contribution: "1 fastest lap", commentary: "Driver 12's delta is 0.2 seconds faster than the reference lap, setting the fastest lap so far." },
      { period: "Lap 11", score: "Positions P2 / P1", player: "Driver 12", contribution: "1 overtake", commentary: "Driver 12 uses DRS to overtake for the lead in this sample race." },
      { period: "Lap 18", score: "Positions P2 / P1", player: "Driver 7", contribution: "1 pit stop", commentary: "Driver 7 makes a pit stop and rejoins behind the leader after the rival's undercut." },
    ],
  },
  badminton: {
    teams: ["Rally Club A", "Rally Club B"],
    startScore: "Games 0–0 · Points 0–0",
    events: [
      { period: "Game 1 · 8–7", score: "Games 0–0 · Points 9–7", player: "Player A", contribution: "1 rally winner", commentary: "Player A wins a long rally with a cross-court smash." },
      { period: "Game 1 · 18–18", score: "Games 0–0 · Points 19–18", player: "Player B", contribution: "1 rally run", commentary: "Player B takes the next point to move within two of the game." },
      { period: "Game 2 · 20–19", score: "Games 1–1 · Points 20–20", player: "Player A", contribution: "1 game point saved", commentary: "Player A saves a game point with a controlled drop shot." },
    ],
  },
  kabaddi: {
    teams: ["North Warriors", "River Raiders"],
    startScore: "0 - 0",
    events: [
      { period: "Raid 1", score: "1 - 0", player: "North #7", contribution: "1 raid point", commentary: "North #7 tags a defender and returns safely from the raid for one point." },
      { period: "Raid 4", score: "1 - 2", player: "River #3", contribution: "1 successful tackle", commentary: "River's defense stops North #7 from returning, scoring a tackle point." },
      { period: "Raid 8", score: "4 - 2", player: "North #7", contribution: "2 raid points", commentary: "North #7 tags two defenders and returns safely, shifting momentum with a multi-point raid." },
    ],
  },
};

function DemoCommentary({ sport, event }) {
  const [explanations, setExplanations] = useState([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!event) return undefined;
    let active = true;
    setExplanations([]);
    setNotice("");
    setError("");
    request("/api/commentary/explain", {
      method: "POST",
      body: JSON.stringify({ sport, text: event.commentary, level: "beginner", use_ai: false }),
    })
      .then((result) => {
        if (active) {
          setExplanations(result.explanations || []);
          setNotice(result.unknown_terms_notice || "");
        }
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      });
    return () => { active = false; };
  }, [event, sport]);

  if (!event) return <p className="demo-commentary-empty">Commentary and jargon explanations will appear as the sample replay advances.</p>;
  return (
    <div className="demo-commentary" aria-live="polite">
      <div className="demo-commentary-line"><Sparkles size={14} /><p>{event.commentary}</p></div>
      {error && <small className="sports-error" role="alert">{error}</small>}
      {explanations.length ? explanations.map((item) => (
        <p className="demo-jargon" key={item.term}><b>{item.term}</b><span>{item.explanation}</span></p>
      )) : notice && <p className="demo-jargon">{notice}</p>}
    </div>
  );
}

function SampleSportReplay({ sport }) {
  const replay = DEMO_REPLAYS[sport];
  const [eventIndex, setEventIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [showCatchup, setShowCatchup] = useState(false);
  const events = replay.events.slice(0, eventIndex);
  const currentEvent = events[events.length - 1] || null;
  const contributions = events.reduce((players, event) => {
    players[event.player] = [...(players[event.player] || []), event.contribution];
    return players;
  }, {});

  useEffect(() => {
    if (!playing || eventIndex >= replay.events.length) return undefined;
    const timer = window.setTimeout(
      () => setEventIndex((index) => Math.min(index + 1, replay.events.length)),
      8000,
    );
    return () => window.clearTimeout(timer);
  }, [eventIndex, playing, replay.events.length]);

  function restart() {
    setEventIndex(0);
    setPlaying(true);
    setShowCatchup(false);
  }

  return (
    <section className="panel sample-replay" aria-label={`${sport} simulated match`}>
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">LOCAL SAMPLE · NOT LIVE DATA</div>
          <h2><Activity size={19} /> {sport === "formula1" ? "Sample race replay" : "Sample match replay"}</h2>
        </div>
        <span className="tiny-label">{eventIndex >= replay.events.length ? "DEMO COMPLETE" : "SIMULATED"}</span>
      </div>
      <p className="panel-description">Illustrative, fictional events demonstrate the dashboard without requiring a sports API. They are never presented as real match results.</p>
      <div className="sample-scoreboard">
        <div><small>{replay.teams[0]}</small><b>{currentEvent?.score || replay.startScore}</b><small>{replay.teams[1]}</small></div>
        <span>{currentEvent?.period || "Before start"}</span>
      </div>
      <DemoCommentary sport={sport} event={currentEvent} />
      <div className="sample-replay-actions">
        <button className="button button-quiet" type="button" onClick={() => setPlaying((value) => !value)} disabled={eventIndex >= replay.events.length}>
          {playing ? <Pause size={14} /> : <Play size={14} />}{playing ? "Pause sample" : "Resume sample"}
        </button>
        <button className="button button-quiet" type="button" onClick={restart}><RotateCcw size={14} /> Replay sample</button>
        <button className="text-button" type="button" onClick={() => setShowCatchup((value) => !value)}><Clock3 size={14} /> Catch me up</button>
      </div>
      <div className="sample-event-list">
        {events.length
          ? events.slice().reverse().map((event, index) => (
            <div className="sample-event" key={`${event.period}-${index}`}>
              <span>{event.period}</span><p>{event.commentary}</p>
            </div>
          ))
          : <p className="demo-commentary-empty">The replay starts automatically and advances every eight seconds.</p>}
      </div>
      {showCatchup && (
        <div className="sample-catchup" role="status">
          {events.length
            ? `Sample summary: ${events.map((event) => event.commentary).join(" ")}`
            : "No sample events have occurred yet."}
        </div>
      )}
      <div className="sample-player-stats">
        <h3>Recorded sample contributions</h3>
        {Object.keys(contributions).length
          ? Object.entries(contributions).map(([player, entries]) => (
            <div key={player}><b>{player}</b><span>{entries.join(" · ")}</span></div>
          ))
          : <p className="demo-commentary-empty">Player contributions appear as sample events occur.</p>}
      </div>
    </section>
  );
}

function GameLine({ game, sport, selected, onSelect }) {
  const home = game.home_team?.full_name || game.home_team?.name || game.home || "Home";
  const away = game.visitor_team?.full_name || game.visitor_team?.name || game.away || "Away";
  const score = game.score
    ? `${game.score[0]} - ${game.score[1]}`
    : game.home_team_score !== undefined
      ? `${game.home_team_score} - ${game.visitor_team_score}`
      : game.status || "Score not reported";
  return (
    <button
      className={`sports-game-line ${selected ? "sports-game-selected" : ""}`}
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
    >
      <b>{home} <span>{score}</span> {away}</b>
      {(game.date || game.status) && <small>{game.date || game.status}</small>}
      <small>{sport === "football" ? "Open match dashboard" : "Open game dashboard"}</small>
    </button>
  );
}

function GameDashboard({ sport, game }) {
  if (sport === "football") {
    const [home, away] = game.score || [];
    const scorers = Object.values(
      (game.goals || []).reduce((groups, goal) => {
        const name = goal.player || "Unknown scorer";
        const current = groups[name] || { name, goals: 0, lastMinute: null };
        current.goals += 1;
        current.lastMinute = goal.minute ?? current.lastMinute;
        groups[name] = current;
        return groups;
      }, {}),
    ).sort((first, second) => second.goals - first.goals);
    return (
      <section className="game-dashboard" aria-label="Football match dashboard">
        <div className="game-dashboard-heading">
          <div>
            <span className="panel-kicker">FOOTBALL MATCH</span>
            <h3>{game.home || "Home"} <span>{home ?? "—"} - {away ?? "—"}</span> {game.away || "Away"}</h3>
          </div>
          <span className="tiny-label">{game.finished ? "FINISHED" : game.status || "STATUS UNKNOWN"}</span>
        </div>
        <div className="game-dashboard-stats">
          <div><small>Kickoff</small><b>{game.date || "Not provided"}</b></div>
          <div><small>Goals recorded</small><b>{game.goals?.length ?? 0}</b></div>
        </div>
        <h4>Recorded scorer contributions</h4>
        {scorers.length ? (
          <div className="game-player-stats football-scorer-stats">
            <div className="game-player-stat-header"><span>PLAYER</span><span>GOALS</span><span>LAST</span></div>
            {scorers.map((scorer) => (
              <div className="game-player-stat-row" key={scorer.name}>
                <b>{scorer.name}</b><span>{scorer.goals}</span><span>{scorer.lastMinute ? `${scorer.lastMinute}′` : "—"}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="panel-description">No goal-scorer statistics were returned for this match.</p>
        )}
        <h4>Match events</h4>
        {game.events?.length ? (
          <ul className="game-event-list">
            {game.events.map((event, index) => (
              <li key={`${event.minute}-${index}`}>
                <b>{event.importance}</b>
                <span>{event.minute ? `${event.minute}′ · ` : ""}{event.player || "Goal"}</span>
                <small>{event.reason}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="panel-description">No goal events are available for this match.</p>
        )}
        <small className="game-dashboard-notice">
          Event assessments are estimates, not live alerts. Possession and player statistics are not included.
        </small>
      </section>
    );
  }

  if (sport === "basketball") {
    const home = game.home_team?.full_name || game.home_team?.name || "Home";
    const away = game.visitor_team?.full_name || game.visitor_team?.name || "Away";
    return (
      <section className="game-dashboard" aria-label="Basketball game dashboard">
        <div className="game-dashboard-heading">
          <div>
            <span className="panel-kicker">NBA GAME</span>
            <h3>{home} <span>{game.home_team_score ?? "—"} - {game.visitor_team_score ?? "—"}</span> {away}</h3>
          </div>
          <span className="tiny-label">{game.status || "STATUS UNKNOWN"}</span>
        </div>
        <div className="game-dashboard-stats">
          <div><small>Date</small><b>{game.date || "Not provided"}</b></div>
          <div><small>Period</small><b>{game.period || "Not reported"}</b></div>
        </div>
        <BasketballPlayerStats gameId={game.id} />
      </section>
    );
  }

  return (
    <section className="game-dashboard" aria-label="Formula 1 session dashboard">
      <div className="game-dashboard-heading">
        <div>
          <span className="panel-kicker">FORMULA 1 SESSION</span>
          <h3>{game.country_name || "Country unavailable"} · {game.session_name || "Session"}</h3>
        </div>
        <span className="tiny-label">{game.year || "HISTORICAL"}</span>
      </div>
      <div className="game-dashboard-stats">
        <div><small>Circuit</small><b>{game.circuit_short_name || "Not provided"}</b></div>
        <div><small>Session date</small><b>{game.date_start || "Not provided"}</b></div>
      </div>
      <p className="game-dashboard-notice">
        This view contains session metadata only. Driver timing and telemetry are not available here.
      </p>
    </section>
  );
}

function BasketballPlayerStats({ gameId }) {
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    setStats(null);
    setStatsError("");
  }, [gameId]);

  async function loadStats() {
    setLoadingStats(true);
    setStatsError("");
    setStats(null);
    try {
      const result = await request(
        `/api/sports/basketball/games/${encodeURIComponent(gameId)}/player-stats`,
      );
      setStats(result.stats);
    } catch (problem) {
      setStatsError(problem.message);
    } finally {
      setLoadingStats(false);
    }
  }

  return (
    <div className="game-player-stat-section">
      <div className="game-player-stat-heading">
        <h4>Individual player statistics</h4>
        <button className="button button-quiet game-stats-button" type="button" onClick={loadStats} disabled={loadingStats || !gameId}>
          {loadingStats ? "Loading…" : "Load player stats"}
        </button>
      </div>
      <p className="game-dashboard-notice">
        Player statistics may not be available for every game.
      </p>
      {statsError && <p className="sports-error" role="alert">{statsError}</p>}
      {stats && (stats.length ? (
        <div className="game-player-stats">
          <div className="game-player-stat-header">
            <span>PLAYER</span><span>MIN</span><span>PTS</span><span>REB</span><span>AST</span><span>STL</span>
          </div>
          {stats.map((item, index) => (
            <div className="game-player-stat-row" key={item.id || item.player?.id || index}>
              <b>{[item.player?.first_name, item.player?.last_name].filter(Boolean).join(" ") || "Player"}</b>
              <span>{item.min || "—"}</span>
              <span>{item.pts ?? "—"}</span>
              <span>{item.reb ?? "—"}</span>
              <span>{item.ast ?? "—"}</span>
              <span>{item.stl ?? "—"}</span>
            </div>
          ))}
        </div>
      ) : stats ? (
        <p className="panel-description">No player stat rows were returned for this game.</p>
      ) : null)}
    </div>
  );
}

export default function SportsWorkbench({ currentBall, sport }) {
  const [sports, setSports] = useState([]);
  const [commentary, setCommentary] = useState("");
  const [level, setLevel] = useState("beginner");
  const [explanation, setExplanation] = useState(null);
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const voiceRecognition = useRef(null);
  const voiceInputSupported = Boolean(getSpeechRecognitionConstructor());
  const [sportsQuestion, setSportsQuestion] = useState("");
  const [sportsAnswer, setSportsAnswer] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [audioConsent, setAudioConsent] = useState(false);
  const [feed, setFeed] = useState(null);
  const [feedLastChecked, setFeedLastChecked] = useState(null);
  const [selectedGame, setSelectedGame] = useState(null);
  const [feedError, setFeedError] = useState("");
  const [feedLoading, setFeedLoading] = useState(false);
  const feedRequestId = useRef(0);
  const feedPollInProgress = useRef(false);
  const [momentum, setMomentum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [league, setLeague] = useState("bl1");
  const [season, setSeason] = useState(CURRENT_YEAR);
  const [matchday, setMatchday] = useState(1);
  const [basketballDate, setBasketballDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [f1Year, setF1Year] = useState(CURRENT_YEAR - 1);

  useEffect(() => {
    feedRequestId.current += 1;
    voiceRecognition.current?.stop();
    voiceRecognition.current = null;
    setVoiceListening(false);
    setInterimTranscript("");
    setVoiceStatus("");
    setFeed(null);
    setFeedLastChecked(null);
    setSelectedGame(null);
    setFeedLoading(false);
    setFeedError("");
    setError("");
    setExplanation(null);
    setSportsAnswer(null);
  }, [sport]);

  useEffect(() => () => {
    const recognition = voiceRecognition.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.stop();
    }
  }, []);

  useEffect(() => {
    let active = true;
    request("/api/sports")
      .then((result) => {
        if (active) setSports(result.sports);
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (sport !== "cricket") return undefined;
    let active = true;
    request("/api/analytics/momentum")
      .then((result) => {
        if (active) setMomentum(result);
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      });
    return () => { active = false; };
  }, [sport, currentBall]);

  const profile = useMemo(
    () => sports.find((item) => item.id === sport),
    [sports, sport],
  );
  const basketballFeedActive = sport === "basketball" && feed !== null;

  async function explain(event) {
    event.preventDefault();
    if (!commentary.trim()) return;
    voiceRecognition.current?.stop();
    setBusy(true);
    setError("");
    try {
      setExplanation(await request("/api/commentary/explain", {
        method: "POST",
        body: JSON.stringify({
          sport,
          text: commentary.trim(),
          level,
          question: "Explain the sport terms relevant to this commentary.",
        }),
      }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function askMatchMind(event) {
    event.preventDefault();
    if (!sportsQuestion.trim()) return;
    setBusy(true);
    setError("");
    try {
      const path = sport === "cricket"
        ? "/api/assistant"
        : `/api/sports/${encodeURIComponent(sport)}/ask`;
      setSportsAnswer(await request(path, {
        method: "POST",
        body: JSON.stringify(
          sport === "cricket"
            ? { question: sportsQuestion.trim() }
            : { question: sportsQuestion.trim(), level },
        ),
      }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function transcribe() {
    if (!audioFile || !audioConsent) return;
    setBusy(true);
    setError("");
    setExplanation(null);
    try {
      const params = new URLSearchParams({ sport, level });
      setExplanation(await request(`/api/commentary/transcribe?${params}`, {
        method: "POST",
        headers: {
          "Content-Type": audioFile.type,
          "X-Commentary-Consent": "true",
        },
        body: audioFile,
      }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function toggleVoiceInput() {
    if (voiceListening) {
      voiceRecognition.current?.stop();
      return;
    }
    if (!voiceConsent) {
      setVoiceStatus("Confirm permission before using microphone voice input.");
      return;
    }
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceStatus("Voice input is not supported in this browser. Paste text or use audio upload instead.");
      return;
    }

    const recognition = new SpeechRecognition();
    let recognitionFailed = false;
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let finalText = "";
      let partialText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript || "";
        if (event.results[index].isFinal) finalText += ` ${transcript}`;
        else partialText += ` ${transcript}`;
      }
      setInterimTranscript(partialText.trim());
      if (finalText.trim()) {
        setCommentary((current) => `${current.trim()} ${finalText.trim()}`.trim().slice(0, 5000));
        setExplanation(null);
      }
    };
    recognition.onerror = (event) => {
      recognitionFailed = true;
      const messages = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in your browser and try again.",
        "service-not-allowed": "The browser speech-recognition service is unavailable or blocked.",
        "audio-capture": "No microphone was found. Connect a microphone and try again.",
        network: "The browser speech-recognition service reported a network error.",
        "no-speech": "No speech was detected. Try speaking closer to the microphone.",
      };
      setVoiceStatus(messages[event.error] || `Voice input failed (${event.error}).`);
      setVoiceListening(false);
      setInterimTranscript("");
    };
    recognition.onend = () => {
      setVoiceListening(false);
      setInterimTranscript("");
      if (!recognitionFailed) {
        setVoiceStatus("Voice input stopped. Review the transcript, then select Explain text.");
      }
      if (voiceRecognition.current === recognition) voiceRecognition.current = null;
    };

    try {
      voiceRecognition.current = recognition;
      recognition.start();
      setVoiceListening(true);
      setVoiceStatus("Listening. Speak near the microphone; select Stop voice input when finished.");
    } catch (problem) {
      voiceRecognition.current = null;
      setVoiceListening(false);
      setVoiceStatus(`Could not start voice input: ${problem.message}`);
    }
  }

  async function loadFeed() {
    const requestId = ++feedRequestId.current;
    setFeed(null);
    setFeedLastChecked(null);
    setSelectedGame(null);
    setFeedError("");
    setFeedLoading(true);
    try {
      let result;
      if (sport === "football") {
        const params = new URLSearchParams({
          league,
          season: String(season),
          matchday: String(matchday),
        });
        result = await request(`/api/sports/football/matches?${params}`);
        result = result.matches;
      } else if (sport === "basketball") {
        const params = new URLSearchParams({ date: basketballDate });
        result = await request(`/api/sports/basketball/games?${params}`);
        result = result.games;
      } else if (sport === "formula1") {
        const params = new URLSearchParams({ year: String(f1Year) });
        result = await request(`/api/sports/formula1/sessions?${params}`);
        result = result.sessions;
      }
      if (requestId === feedRequestId.current) {
        setFeed(result);
        setSelectedGame(result?.[0] || null);
        setFeedLastChecked(new Date());
      }
    } catch (problem) {
      if (requestId === feedRequestId.current) {
        setFeedError(problem.message);
      }
    } finally {
      if (requestId === feedRequestId.current) {
        setFeedLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!basketballFeedActive) return undefined;
    let active = true;
    const refreshBasketballScores = async () => {
      if (feedPollInProgress.current || document.visibilityState !== "visible") return;
      feedPollInProgress.current = true;
      const requestId = ++feedRequestId.current;
      try {
        const params = new URLSearchParams({ date: basketballDate });
        const result = await request(`/api/sports/basketball/games?${params}`);
        if (active && requestId === feedRequestId.current) {
          const games = result.games || [];
          setFeed(games);
          setSelectedGame((current) => (
            games.find((game) => game.id === current?.id) || games[0] || null
          ));
          setFeedLastChecked(new Date());
          setFeedError("");
        }
      } catch (problem) {
        if (active && requestId === feedRequestId.current) {
          setFeedError(problem.message);
        }
      } finally {
        feedPollInProgress.current = false;
      }
    };
    const timer = window.setInterval(refreshBasketballScores, 65_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [basketballFeedActive, basketballDate]);

  return (
    <section className="panel sports-workbench">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">{profile?.name?.toUpperCase() || "SPORT"} DASHBOARD</div>
          <h2><Activity size={19} /> {profile?.name || "Sport"} dashboard</h2>
        </div>
        <span className="tiny-label">INDIVIDUAL DASHBOARD</span>
      </div>
      {loading ? (
        <p className="panel-description">Loading sport profiles…</p>
      ) : (
        <>
          <SportRecords sport={sport} />

          {sport !== "cricket" && DEMO_REPLAYS[sport] && !(sport === "basketball" && feed !== null) && (
            <SampleSportReplay key={sport} sport={sport} />
          )}

          {sport === "cricket" && momentum && (
            <div className="momentum-read">
              <strong>CRICKET MOMENTUM · RULES + ML</strong>
              <p>{momentum.trend}.</p>
              <small>
                Recent three-over mean: {momentum.recent_three_over_mean_runs} runs.
                {momentum.unusual_overs.length
                  ? ` Unusual replay overs: ${momentum.unusual_overs.map((item) => item.over + 1).join(", ")}.`
                  : " No unusual overs identified."}
              </small>
              <small>{momentum.model_note}</small>
            </div>
          )}

          {["football", "basketball", "formula1"].includes(sport) && (
            <div className="provider-controls">
              {sport === "football" && (
                <>
                  <label>League
                    <input value={league} maxLength={20} onChange={(event) => setLeague(event.target.value)} />
                  </label>
                  <label>Season
                    <input type="number" min="2000" max="2100" value={season} onChange={(event) => setSeason(Number(event.target.value))} />
                  </label>
                  <label>Matchday
                    <input type="number" min="1" max="60" value={matchday} onChange={(event) => setMatchday(Number(event.target.value))} />
                  </label>
                </>
              )}
              {sport === "basketball" && (
                <label>Date
                  <input
                    type="date"
                    value={basketballDate}
                    onChange={(event) => {
                      setBasketballDate(event.target.value);
                      setFeed(null);
                      setFeedLastChecked(null);
                      setSelectedGame(null);
                      setFeedError("");
                    }}
                  />
                </label>
              )}
              {sport === "formula1" && (
                <label>Historical season
                  <input type="number" min="2023" max={CURRENT_YEAR - 1} value={f1Year} onChange={(event) => setF1Year(Number(event.target.value))} />
                </label>
              )}
              <button className="button button-quiet sports-load-button" onClick={loadFeed} disabled={feedLoading}>
                {feedLoading
                  ? sport === "basketball" ? "Loading scores…" : "Loading games…"
                  : sport === "basketball"
                    ? feed !== null ? "Refresh now" : "Load NBA scores"
                    : "Load games"}
              </button>
              {feedError && <p className="sports-error" role="alert">{feedError}</p>}
              {feed && (
                <div className="sports-feed-list">
                  {feed.length
                    ? feed.slice(0, 8).map((item, index) => (
                      sport === "formula1"
                        ? <button
                          className={`sports-game-line ${selectedGame === item ? "sports-game-selected" : ""}`}
                          type="button"
                          key={item.session_key || index}
                          onClick={() => setSelectedGame(item)}
                          aria-pressed={selectedGame === item}
                        >
                          <b>{item.country_name} · {item.session_name}</b>
                          <small>{item.date_start}</small>
                          <small>Open session dashboard</small>
                        </button>
                        : <GameLine
                          key={item.id || item.game_id || index}
                          game={item}
                          sport={sport}
                          selected={selectedGame === item}
                          onSelect={() => setSelectedGame(item)}
                        />
                    ))
                    : <p className="panel-description">No events were returned for this selection.</p>}
                </div>
              )}
              {selectedGame && (
                <GameDashboard sport={sport} game={selectedGame} />
              )}
              {sport === "basketball" && (
                <small className="sports-feed-notice">
                  {feed === null
                    ? "Load games to start automatic score refreshes."
                    : `Scores refresh about once a minute while this page is open. Last checked ${feedLastChecked?.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) || "just now"}.`}
                </small>
              )}
              {sport === "football" && (
                <small className="sports-feed-notice">
                  Recorded-event importance is an on-demand assessment, not a live alert or push notification.
                </small>
              )}
            </div>
          )}
          {sport === "cricket" && (
            <p className="panel-description sports-replay-note">
              The match centre above remains the Cricsheet historical replay. It is not a live cricket feed.
            </p>
          )}
          {["tennis", "badminton", "kabaddi"].includes(sport) && (
            <p className="panel-description sports-replay-note">
              The sample replay above is fictional, not a real match. Glossary and metric definitions below use reference material.
            </p>
          )}

          <form className="sports-question-form" onSubmit={askMatchMind}>
            <h3><CircleHelp size={15} /> Ask MatchMind</h3>
            <textarea
              value={sportsQuestion}
              maxLength={500}
              onChange={(event) => setSportsQuestion(event.target.value)}
              placeholder={sport === "cricket"
                ? "Ask about the current simulated chase…"
                : "Ask about a verified rule, term, or metric…"}
              rows={2}
            />
            <button className="button button-quiet" type="submit" disabled={busy || !sportsQuestion.trim()}>
              {busy ? "Checking…" : "Ask"}
            </button>
          </form>
          {sportsAnswer && (
            <div className="sports-answer">
              <p>{sportsAnswer.answer}</p>
              {sportsAnswer.evidence?.length > 0 && (
                <small>This answer uses glossary evidence, not match data.</small>
              )}
              {sportsAnswer.ai_warning && <small>{sportsAnswer.ai_warning}</small>}
            </div>
          )}

          {profile && (
            <>
              <div className="sport-knowledge">
                <h3><BookOpen size={15} /> Sport-specific metrics and events</h3>
                {Object.entries(profile.metrics).slice(0, 4).map(([name, definition]) => (
                  <p key={name}><b>{name.replaceAll("_", " ")}</b> {definition}</p>
                ))}
                <div className="sport-event-definitions">
                  {Object.entries(profile.events).slice(0, 3).map(([name, definition]) => (
                    <span key={name}><b>{name.replaceAll("_", " ")}</b>: {definition}</span>
                  ))}
                </div>
                {profile.regulations?.length > 0 && (
                  <div className="sport-regulations">
                    <h4>Rules &amp; regulations</h4>
                    <div className="sport-regulation-list">
                      {profile.regulations.map((item) => (
                        <article key={item.title}>
                          <b>{item.title}</b>
                          <p>{item.summary}</p>
                          <a href={item.url} target="_blank" rel="noreferrer">
                            Source: {item.source}
                          </a>
                        </article>
                      ))}
                    </div>
                    <small>Rule details can vary by competition; check the event's regulations for a ruling.</small>
                  </div>
                )}
              </div>
              <form className="commentary-form" onSubmit={explain}>
                <h3><Sparkles size={15} /> Explain commentary jargon</h3>
                <label>Explanation level
                  <select value={level} onChange={(event) => setLevel(event.target.value)}>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="expert">Expert</option>
                  </select>
                </label>
                <textarea
                  value={commentary}
                  maxLength={5000}
                  onChange={(event) => setCommentary(event.target.value)}
                  placeholder="Paste commentary or dictate it with voice input…"
                  rows={3}
                />
                <label
                  className="audio-consent voice-input-consent"
                  style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}
                >
                  <input
                    type="checkbox"
                    checked={voiceConsent}
                    onChange={(event) => setVoiceConsent(event.target.checked)}
                    style={{ flexShrink: 0, marginTop: "3px" }}
                  />
                  I have permission to capture this commentary and understand browser speech recognition may process audio through its service.
                </label>
                <div className="voice-input-controls">
                  <button
                    className="button button-quiet"
                    type="button"
                    onClick={toggleVoiceInput}
                    disabled={!voiceInputSupported && !voiceListening}
                    aria-pressed={voiceListening}
                  >
                    {voiceListening ? <MicOff size={14} /> : <Mic size={14} />}
                    {voiceListening ? "Stop voice input" : "Start voice input"}
                  </button>
                  {!voiceInputSupported && <small>This browser does not support microphone speech recognition.</small>}
                </div>
                {voiceStatus && <small className="voice-input-status" role="status">{voiceStatus}</small>}
                {interimTranscript && <small className="voice-input-interim" aria-live="polite">Hearing: {interimTranscript}</small>}
                <button className="button button-primary" type="submit" disabled={busy || !commentary.trim()}>
                  {busy ? "Working…" : "Explain text"}
                </button>
              </form>

              <div className="audio-upload">
                <h3><AudioLines size={15} /> Explain permitted commentary audio</h3>
                <label className="audio-file">
                  <Upload size={15} />
                  <span>{audioFile?.name || "Choose an audio file (25 MB max)"}</span>
                  <input
                    type="file"
                    accept="audio/flac,audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,video/mp4"
                    onChange={(event) => {
                      setAudioFile(event.target.files?.[0] || null);
                      setExplanation(null);
                    }}
                  />
                </label>
                <label className="audio-consent">
                  <input
                    type="checkbox"
                    checked={audioConsent}
                    onChange={(event) => setAudioConsent(event.target.checked)}
                  />
                  I have permission to process this audio and consent to sending it to Groq Whisper.
                </label>
                <button
                  className="button button-quiet"
                  onClick={transcribe}
                  disabled={busy || !audioFile || !audioConsent}
                >
                  {busy ? "Transcribing…" : "Transcribe and explain"}
                </button>
                <small>Uploads are sent to Groq for transcription; MatchMind does not store them. Never upload DRM-protected or unauthorized audio.</small>
              </div>

              {error && <p className="sports-error" role="alert">{error}</p>}
              {explanation && (
                <div className="commentary-result">
                  {explanation.transcript && <blockquote>{explanation.transcript}</blockquote>}
                  {explanation.explanations.length
                    ? explanation.explanations.map((item) => (
                      <p key={item.term}><b>{item.term}</b> {item.explanation}</p>
                    ))
                    : <p>{explanation.unknown_terms_notice}</p>}
                  <small>{explanation.ai_mode}. {explanation.ai_warning || explanation.audio_notice || ""}</small>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
