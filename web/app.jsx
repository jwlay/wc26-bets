import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GROUPS, LETTERS, R, FLAG, R32, R16, QF, SF, KO_ORDER,
  computeBracket, groupProbs, advChance, pWin, tier, pct, odds,
  ticketSummary, evaluate, emptyPicks,
} from "../shared/model.js";

const TIER_CLASS = { fair: "badge-fair", comp: "badge-comp", yellow: "badge-yellow", red: "badge-red" };
const Badge = ({ p }) => {
  const t = tier(p);
  return <span className={`badge ${TIER_CLASS[t.k]}`}>{t.label}</span>;
};
const Team = ({ team, label }) =>
  team ? <span>{FLAG[team]} {team}</span> : <span style={{ color: "var(--dim)" }}>{label || "—"}</span>;

async function api(path, opts) {
  const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || `${r.status}`);
  return body;
}

function App() {
  const [tab, setTab] = useState("groups");
  const [bets, setBets] = useState(emptyPicks());
  const [results, setResults] = useState(emptyPicks());
  const [locked, setLocked] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [syncAvailable, setSyncAvailable] = useState(false);
  const [editResults, setEditResults] = useState(false);
  const [note, setNote] = useState(null);
  const [saveState, setSaveState] = useState("");
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef(null);
  const skipSave = useRef(true);

  /* load */
  useEffect(() => {
    api("/api/state").then((s) => {
      setBets({ ...emptyPicks(), ...s.bets });
      setResults({ ...emptyPicks(), ...s.results });
      setLocked(s.locked); setLastSync(s.lastSync); setSyncAvailable(s.syncAvailable);
      setLoaded(true);
      skipSave.current = true;
    }).catch(() => setNote("Could not reach the server — changes will not be saved."));
  }, []);

  /* debounced autosave of whichever set is being edited */
  const current = editResults ? results : bets;
  const setCurrent = editResults ? setResults : setBets;
  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    setSaveState("saving…");
    clearTimeout(saveTimer.current);
    const payload = editResults ? results : bets;
    const url = editResults ? "/api/results" : "/api/bets";
    saveTimer.current = setTimeout(() => {
      api(url, { method: "PUT", body: JSON.stringify(payload) })
        .then(() => setSaveState("saved ✓"))
        .catch((e) => setSaveState(`not saved: ${e.message}`));
    }, 500);
  }, [bets, results]); // eslint-disable-line

  const B = useMemo(
    () => computeBracket(current.groupOrder, current.thirds, current.koPicks),
    [current]
  );
  const betSummary = useMemo(() => ticketSummary(bets), [bets]);
  const ev = useMemo(() => evaluate(bets, results), [bets, results]);

  const thirdsByLetter = useMemo(() => {
    const o = {};
    LETTERS.forEach((g) => { o[g] = (current.groupOrder[g] || [])[2] || null; });
    return o;
  }, [current]);

  const groupsDone = LETTERS.filter((g) => (current.groupOrder[g] || []).filter(Boolean).length === 3).length;
  const koDone = KO_ORDER.filter((id) => B.eff[id]).length;
  const betsLocked = locked && !editResults;

  /* actions */
  const tapTeam = (g, team) => {
    if (betsLocked) return;
    setCurrent((prev) => {
      const cur = [...(prev.groupOrder[g] || [null, null, null])];
      const idx = cur.indexOf(team);
      if (idx >= 0) { for (let i = idx; i < 3; i++) cur[i] = null; }
      else { const free = cur.indexOf(null); if (free >= 0) cur[free] = team; }
      return { ...prev, groupOrder: { ...prev.groupOrder, [g]: cur } };
    });
    setNote(null);
  };
  const resetGroup = (g) => !betsLocked &&
    setCurrent((p) => ({ ...p, groupOrder: { ...p.groupOrder, [g]: [null, null, null] } }));
  const toggleThird = (g) => {
    if (betsLocked) return;
    setCurrent((prev) => {
      if (prev.thirds.includes(g)) return { ...prev, thirds: prev.thirds.filter((x) => x !== g) };
      if (prev.thirds.length >= 8) { setNote("Eight third-placed teams are already selected — remove one first."); return prev; }
      return { ...prev, thirds: [...prev.thirds, g] };
    });
  };
  const pickKo = (id, team) => !betsLocked &&
    (setCurrent((p) => ({ ...p, koPicks: { ...p.koPicks, [id]: team } })), setNote(null));
  const clearStale = () =>
    setCurrent((p) => {
      const n = { ...p.koPicks };
      B.stale.forEach((id) => delete n[id]);
      return { ...p, koPicks: n };
    });
  const resetAll = () => !betsLocked && setCurrent(emptyPicks());

  const autoFill = () => {
    if (betsLocked) return;
    const go = {};
    LETTERS.forEach((g) => { go[g] = [...GROUPS[g]].sort((a, b) => R[b] - R[a]).slice(0, 3); });
    const th = [...LETTERS].sort((a, b) => R[go[b][2]] - R[go[a][2]]).slice(0, 8);
    let picks = {};
    for (const id of KO_ORDER) {
      const { teams } = computeBracket(go, th, picks);
      const [h, a] = teams[id] || [null, null];
      if (h && a) picks = { ...picks, [id]: R[h] >= R[a] ? h : a };
    }
    setCurrent({ groupOrder: go, thirds: th, koPicks: picks });
    setNote("Filled with the rating favorites — overwrite anything you disagree with.");
  };

  const toggleLock = async () => {
    const next = !locked;
    await api("/api/lock", { method: "POST", body: JSON.stringify({ locked: next }) });
    setLocked(next);
    setNote(next ? "Ticket locked — your bets are now frozen for the tournament." : "Ticket unlocked.");
  };
  const doSync = async () => {
    setNote("Syncing results…");
    try {
      const r = await api("/api/sync", { method: "POST" });
      const s = await api("/api/state");
      setResults({ ...emptyPicks(), ...s.results });
      setLastSync(r.lastSync);
      skipSave.current = true;
      setNote(r.lastSync.note);
    } catch (e) { setNote(`Sync failed: ${e.message}`); }
  };
  const statusOf = (id) => {
    const item = ev.items.find((x) => x.cat === "Knockout" && x.desc.endsWith(`Match ${id}`));
    return item ? item.status : null;
  };

  /* ---------- components ---------- */
  const MatchCard = ({ id, title }) => {
    const [h, a] = B.teams[id] || [null, null];
    const [lh, la] = B.labels[id] || ["", ""];
    const pick = B.eff[id];
    const ready = h && a;
    const st = !editResults ? statusOf(id) : null;
    return (
      <div className="card">
        <div className="match-head">
          <span>{title || `Match ${id}`}</span>
          <span style={{ display: "flex", gap: 6 }}>
            {st === "correct" && <span className="st-correct">✓ hit</span>}
            {st === "wrong" && <span className="st-wrong">✗ missed</span>}
            {pick && <Badge p={pWin(pick, pick === h ? a : h)} />}
          </span>
        </div>
        <div className="match-body">
          {[[h, lh, a], [a, la, h]].map(([team, label, opp], i) => (
            <button key={i} disabled={!ready || betsLocked}
              onClick={() => team && pickKo(id, team)}
              className={`pick-btn ${pick === team && team ? "picked" : ""} ${pick && pick !== team ? "dimmed" : ""} ${!ready ? "waiting" : ""}`}>
              <div className="name"><Team team={team} label={label} /></div>
              <div className="sub">
                {team && opp ? `win chance ${pct(pWin(team, opp))}` : team ? "waiting for opponent" : "not decided yet"}
              </div>
            </button>
          ))}
        </div>
        {!ready && <div className="match-note">Complete the earlier picks that feed this match to unlock it.</div>}
      </div>
    );
  };

  const MiniMatch = ({ id }) => {
    const [h, a] = B.teams[id] || [null, null];
    const [lh, la] = B.labels[id] || ["", ""];
    const pick = B.eff[id];
    const Row = ({ team, label }) => (
      <div className={`mrow ${pick === team && team ? "picked" : pick && team ? "other" : ""}`}>
        <span className="truncate">{team ? `${FLAG[team]} ${team}` : label}</span>
        {pick === team && team && <span style={{ color: "var(--pitch)" }}>✓</span>}
      </div>
    );
    return (
      <div className="mini">
        <div className="mid">M{id}</div>
        <Row team={h} label={lh} /><Row team={a} label={la} />
      </div>
    );
  };

  const tabs = [
    ["groups", "Groups"], ["thirds", "Best 3rds"], ["knockout", "Knockout"],
    ["bracket", "Bracket"], ["live", "Live check"], ["ticket", "My ticket"],
  ];

  return (
    <>
      <header className="header">
        <div className="wrap header-row">
          <div>
            <div className="eyebrow">United States · Canada · Mexico — June 11 to July 19</div>
            <h1 className="display">World Cup 2026 · Bet Builder</h1>
          </div>
          <div className="odds-chip">
            <div className="label">Your full ticket lands at roughly</div>
            <div className="value display">{odds(betSummary.p)}</div>
          </div>
        </div>
      </header>

      <nav className="tabs">
        <div className="wrap tabs-row">
          {tabs.map(([k, label]) => (
            <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{label}</button>
          ))}
          <div className="tabs-actions">
            <span className="save-state">{saveState}</span>
            <button className="btn btn-primary" onClick={autoFill} disabled={betsLocked}>Auto-fill favorites</button>
            <button className="btn btn-ghost" onClick={resetAll} disabled={betsLocked}>Reset</button>
          </div>
        </div>
      </nav>

      <div className="wrap">
        {editResults && (
          <div className="banner banner-results">
            <strong>Entering actual results.</strong> Everything you pick in Groups / Best 3rds / Knockout is saved as
            what really happened, not as a bet.
            <button className="btn btn-dark spacer" onClick={() => { setEditResults(false); skipSave.current = true; }}>
              Back to my bets
            </button>
          </div>
        )}
        {locked && !editResults && (
          <div className="banner banner-ok">
            🔒 Your ticket is locked — results can still be entered, bets can't be changed.
          </div>
        )}
        {B.stale.length > 0 && (
          <div className="banner banner-warn">
            <strong>Heads up:</strong> {B.stale.length} knockout pick{B.stale.length > 1 ? "s" : ""} no longer
            match your group-stage {editResults ? "results" : "bets"} and {B.stale.length > 1 ? "are" : "is"} suspended.
            <button className="btn btn-dark spacer" onClick={clearStale}>Remove outdated picks</button>
          </div>
        )}
        {note && <div className="banner banner-ok">{note}</div>}
      </div>

      <main className="wrap">
        {/* ===== GROUPS ===== */}
        {tab === "groups" && (
          <>
            <p className="lede">
              Tap teams in finishing order — 1st, 2nd, then 3rd; the fourth team is eliminated.
              Picks feed every later round, so contradictory bets can't happen. {groupsDone}/12 groups decided.
            </p>
            <div className="grid">
              {LETTERS.map((g) => {
                const cur = current.groupOrder[g] || [null, null, null];
                const done = cur.filter(Boolean).length;
                const gp = groupProbs(g, cur);
                return (
                  <div className="card" key={g}>
                    <div className="card-head">
                      <span className="display">Group {g}</span>
                      {done > 0 && !betsLocked && <button className="btn" onClick={() => resetGroup(g)}>reset</button>}
                    </div>
                    {GROUPS[g].map((t) => {
                      const rank = cur.indexOf(t);
                      const out = done === 3 && rank === -1;
                      return (
                        <button key={t} onClick={() => tapTeam(g, t)}
                          className={`team-row ${rank >= 0 ? "ranked" : ""} ${out ? "out" : ""}`}>
                          <Team team={t} />
                          <span className="meta">
                            <span className="rating">{R[t]}</span>
                            {rank >= 0 && <span className={`rank-pill rank-${rank}`}>{["1st", "2nd", "3rd"][rank]}</span>}
                            {out && <span className="out-pill">OUT</span>}
                          </span>
                        </button>
                      );
                    })}
                    {gp && !editResults && (
                      <div className="card-foot">
                        <Badge p={gp.winner} />
                        <span>{cur[0]} top the group: {pct(gp.winner)}{done === 3 ? ` · exact top three: ${pct(gp.full)}` : ""}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ===== THIRDS ===== */}
        {tab === "thirds" && (
          <>
            <p className="lede">
              Eight of the twelve third-placed teams advance. Pick which eight survive — {current.thirds.length}/8 selected.
              Bracket slots follow FIFA's allowed-group rules automatically.
            </p>
            {groupsDone < 12 && (
              <div className="banner banner-warn" style={{ marginBottom: 14 }}>
                Decide all twelve groups first — {12 - groupsDone} still open. You can pre-select group letters below.
              </div>
            )}
            <div className="grid-3">
              {LETTERS.map((g) => {
                const t = thirdsByLetter[g];
                const sel = current.thirds.includes(g);
                const a = groupsDone === 12 ? advChance(g, thirdsByLetter) : null;
                return (
                  <button key={g} className={`third-btn ${sel ? "sel" : ""}`} onClick={() => toggleThird(g)}>
                    <div>
                      <div className="eyebrow" style={{ color: "var(--dim)" }}>3rd · Group {g}</div>
                      <div style={{ fontWeight: 600 }}>{t ? <Team team={t} /> : <span style={{ color: "var(--dim)" }}>not picked yet</span>}</div>
                      {sel && a != null && !editResults && (
                        <div style={{ fontSize: 12, color: "var(--dim)", marginTop: 4 }}>
                          ≈{pct(a)} to make the cut · <Badge p={a} />
                        </div>
                      )}
                    </div>
                    <span className="tick">{sel ? "✓" : "○"}</span>
                  </button>
                );
              })}
            </div>
            {groupsDone === 12 && current.thirds.length === 8 && !B.thirdAssign && (
              <div className="banner banner-err">This combination can't be placed into the bracket slots — adjust your selection.</div>
            )}
          </>
        )}

        {/* ===== KNOCKOUT ===== */}
        {tab === "knockout" && (
          <>
            <p className="lede">
              Every match only offers the two teams your earlier picks actually send there.
              The referee cards rate how realistic each call is. {koDone}/32 knockout picks made.
            </p>
            {[
              ["Round of 32", R32.map((m) => m.id)],
              ["Round of 16", R16.map((m) => m[0])],
              ["Quarter-finals", QF.map((m) => m[0])],
              ["Semi-finals", SF.map((m) => m[0])],
            ].map(([name, ids]) => (
              <section key={name}>
                <h2 className="display section-title">{name}</h2>
                <div className="grid-2">{ids.map((id) => <MatchCard key={id} id={id} />)}</div>
              </section>
            ))}
            <section>
              <h2 className="display section-title">The decisive day</h2>
              <div className="grid-2">
                <MatchCard id={103} title="3rd-place match · Miami" />
                <MatchCard id={104} title="Final · MetLife Stadium, July 19" />
              </div>
            </section>
          </>
        )}

        {/* ===== BRACKET ===== */}
        {tab === "bracket" && (
          <>
            <p className="lede">The whole road to MetLife — who meets whom, based on your picks. Scroll sideways. ✓ marks your winner.</p>
            <div className="bracket-scroll">
              <div className="bracket">
                {[
                  ["Round of 32", R32.map((m) => m.id)],
                  ["Round of 16", R16.map((m) => m[0])],
                  ["Quarter-finals", QF.map((m) => m[0])],
                  ["Semi-finals", SF.map((m) => m[0])],
                ].map(([name, ids]) => (
                  <div className="bracket-col" key={name}>
                    <div className="col-title">{name}</div>
                    <div className="col-body">{ids.map((id) => <MiniMatch key={id} id={id} />)}</div>
                  </div>
                ))}
                <div className="bracket-col">
                  <div className="col-title">Final &amp; bronze</div>
                  <div className="col-body">
                    <div>
                      <div className="mid" style={{ fontSize: 10, color: "var(--dim)", marginBottom: 4 }}>FINAL · JULY 19</div>
                      <MiniMatch id={104} />
                      {B.eff[104] && (
                        <div className="champ-box">
                          <div className="label">Your world champion</div>
                          <div className="display">{FLAG[B.eff[104]]} {B.eff[104]}</div>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="mid" style={{ fontSize: 10, color: "var(--dim)", marginBottom: 4 }}>3RD PLACE · MIAMI</div>
                      <MiniMatch id={103} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ===== LIVE CHECK ===== */}
        {tab === "live" && (
          <>
            <p className="lede">
              How your ticket is holding up as the tournament plays out.
              {lastSync ? ` Last sync: ${new Date(lastSync.at).toLocaleString()} — ${lastSync.note}` : " No results yet."}
            </p>
            <div className="stat-cards">
              <div className="stat"><div className="num display">{ev.totals.points}</div><div className="label">points</div></div>
              <div className="stat"><div className="num display st-correct">{ev.totals.correct}</div><div className="label">correct</div></div>
              <div className="stat"><div className="num display st-wrong">{ev.totals.wrong}</div><div className="label">wrong</div></div>
              <div className="stat"><div className="num display">{ev.totals.pending}</div><div className="label">pending</div></div>
              <div className="stat"><div className="num display">{ev.totals.maxPossible}</div><div className="label">still reachable</div></div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
              <button className="btn btn-primary" onClick={doSync} disabled={!syncAvailable}>
                {syncAvailable ? "Sync results now" : "Sync needs FOOTBALL_DATA_API_KEY"}
              </button>
              <button className="btn" onClick={() => { setEditResults(true); setTab("groups"); skipSave.current = true; }}>
                Enter results manually
              </button>
              <a className="btn" href="/api/pdf">Download ticket as PDF</a>
            </div>
            {ev.items.length === 0 ? (
              <p className="lede">Make some bets first — then this page tracks every one of them.</p>
            ) : (
              <table className="result-table">
                <thead>
                  <tr><th>Bet</th><th>Your pick</th><th>Actual</th><th>Status</th><th>Pts</th></tr>
                </thead>
                <tbody>
                  {ev.items.map((it, i) => (
                    <tr key={i}>
                      <td>{it.desc}</td>
                      <td>{FLAG[it.pick] || ""} {it.pick}</td>
                      <td>{it.actual ? `${FLAG[it.actual] || ""} ${it.actual}` : "—"}</td>
                      <td className={`st-${it.status}`}>
                        {it.status === "correct" ? "✓ hit" : it.status === "wrong" ? "✗ missed" : "… pending"}
                      </td>
                      <td>{it.pts}/{it.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {/* ===== TICKET ===== */}
        {tab === "ticket" && (
          <>
            <div className="podium">
              {[
                ["Champion", betSummary.bracket.eff[104]],
                ["Runner-up", betSummary.bracket.eff[104] && betSummary.bracket.teams[104]
                  ? betSummary.bracket.teams[104].find((t) => t && t !== betSummary.bracket.eff[104]) : null],
                ["Third place", betSummary.bracket.eff[103]],
              ].map(([label, team]) => (
                <div className="card" key={label}>
                  <div className="label">{label}</div>
                  <div className="name display">{team ? <>{FLAG[team]} {team}</> : <span style={{ color: "var(--dim)", fontFamily: "inherit" }}>not decided</span>}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{ padding: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                <h2 className="display" style={{ margin: 0, fontSize: 19 }}>Is this ticket realistic?</h2>
                <span style={{ color: "var(--dim)", fontSize: 13 }}>
                  groups {betSummary.groupsDone}/12 · thirds {bets.thirds.length}/8 · knockout {KO_ORDER.filter((id) => betSummary.bracket.eff[id]).length}/32
                </span>
              </div>
              <p style={{ margin: "10px 0 0" }}>
                Every pick on its own can be sensible — but they multiply. The chance that <em>this exact ticket</em> plays
                out is about <strong>{odds(betSummary.p)}</strong>. Even an all-favorites bracket lands in
                1-in-millions territory; that's bracket life.
              </p>
              {betSummary.warnings.length > 0 ? (
                <ul className="warn-list">
                  {betSummary.warnings.map((wn, i) => (
                    <li key={i}><span className={`badge ${TIER_CLASS[wn.t.k]}`}>{wn.t.label}</span><span>{wn.text}</span></li>
                  ))}
                </ul>
              ) : (
                <p style={{ marginBottom: 0 }}><span className="badge badge-fair">Fair-play pick</span> No yellow or red cards — a disciplined, favorite-heavy ticket.</p>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a className="btn btn-primary" href="/api/pdf">Download ticket as PDF</a>
              <button className="btn" onClick={toggleLock}>{locked ? "Unlock ticket" : "Lock ticket for the tournament"}</button>
            </div>
            <p className="foot-note">
              Probabilities come from a simple Elo-style model (estimated June 2026 strengths) — a rough guide, not betting advice.
              Third-place bracket slots follow FIFA's allowed-group lists; where FIFA's Annex C permits several arrangements, one valid arrangement is shown.
            </p>
          </>
        )}
      </main>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
