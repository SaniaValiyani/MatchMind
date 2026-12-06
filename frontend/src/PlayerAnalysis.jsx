import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, CircleHelp, Sparkles } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";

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

export default function PlayerAnalysis({ currentBall }) {
  const [players, setPlayers] = useState([]);
  const [definitions, setDefinitions] = useState({});
  const [playerA, setPlayerA] = useState("");
  const [playerB, setPlayerB] = useState("");
  const [question, setQuestion] = useState(
    "Compare their batting contributions and explain the main differences.",
  );
  const [level, setLevel] = useState("beginner");
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    request("/api/players/analysis")
      .then((result) => {
        if (!active) return;
        const names = result.players.map((player) => player.name);
        const nextA = names.includes(playerA) ? playerA : names[0] || "";
        const nextB = names.includes(playerB) && playerB !== nextA
          ? playerB
          : names.find((name) => name !== nextA) || "";
        setPlayers(result.players);
        setDefinitions(result.metric_definitions);
        setPlayerA(nextA);
        setPlayerB(nextB);
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [currentBall]);

  const selectedPlayer = useMemo(
    () => players.find((player) => player.name === playerA),
    [players, playerA],
  );

  async function compare() {
    setComparing(true);
    setError("");
    try {
      setComparison(await request("/api/players/compare", {
        method: "POST",
        body: JSON.stringify({ player_a: playerA, player_b: playerB, question, level }),
      }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setComparing(false);
    }
  }

  return (
    <section className="panel player-analysis-panel">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">EVIDENCE-BASED PLAYER READ</div>
          <h2><Sparkles size={19} /> Understand the numbers</h2>
        </div>
        <span className="tiny-label">INNINGS DATA</span>
      </div>
      {loading ? (
        <p className="panel-description">Calculating from recorded deliveries…</p>
      ) : (
        <>
          {selectedPlayer && (
            <div className="player-read">
              <div className="read-player">{selectedPlayer.name}</div>
              <p>
                {selectedPlayer.runs} runs from {selectedPlayer.balls} balls, at a
                strike rate of {selectedPlayer.strike_rate}. {selectedPlayer.fours} fours
                and {selectedPlayer.sixes} sixes contributed {selectedPlayer.boundary_share_percent}%
                of those runs; {selectedPlayer.dismissed ? "dismissed" : "not out"}.
              </p>
              {selectedPlayer.sample_note && <small>{selectedPlayer.sample_note}</small>}
            </div>
          )}
          <div className="metric-definitions">
            <div><CircleHelp size={14} /><span><b>Strike rate</b> {definitions.strike_rate}</span></div>
            <div><CircleHelp size={14} /><span><b>Boundary share</b> {definitions.boundary_share_percent}</span></div>
          </div>
          <div className="comparison-controls">
            <label>
              Player A
              <select value={playerA} onChange={(event) => setPlayerA(event.target.value)}>
                {players.map((player) => <option key={player.name}>{player.name}</option>)}
              </select>
            </label>
            <ArrowLeftRight size={16} aria-hidden="true" />
            <label>
              Player B
              <select value={playerB} onChange={(event) => setPlayerB(event.target.value)}>
                {players.map((player) => <option key={player.name}>{player.name}</option>)}
              </select>
            </label>
            <label>
              Explanation level
              <select value={level} onChange={(event) => setLevel(event.target.value)}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <button
              className="button button-primary"
              onClick={compare}
              disabled={comparing || !playerA || !playerB || playerA === playerB}
            >
              {comparing ? "Comparing…" : "Compare"}
            </button>
          </div>
          <label className="comparison-question">
            Question for the comparison
            <input
              value={question}
              maxLength={300}
              onChange={(event) => setQuestion(event.target.value)}
            />
          </label>
          {error && <p className="analysis-error" role="alert">{error}</p>}
          {comparison && (
            <div className="comparison-result">
              <div className="comparison-players">
                {comparison.players.map((player) => (
                  <div key={player.name}>
                    <b>{player.name}</b>
                    <span>{player.runs} runs · SR {player.strike_rate} · {player.balls} balls · {player.dismissed ? "out" : "not out"}</span>
                  </div>
                ))}
              </div>
              <p>{comparison.answer}</p>
              <small>
                Snapshot when the comparison ran. {comparison.mode}. {comparison.ai_warning || ""}
              </small>
            </div>
          )}
        </>
      )}
    </section>
  );
}
