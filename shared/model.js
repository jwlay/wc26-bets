/* Shared World Cup 2026 model: tournament data, bracket logic,
   probability model, and bet evaluation. Used by server and client. */

export const GROUPS = {
  A: ["Mexico", "South Africa", "South Korea", "Czechia"],
  B: ["Canada", "Bosnia & Herzegovina", "Qatar", "Switzerland"],
  C: ["Brazil", "Morocco", "Haiti", "Scotland"],
  D: ["United States", "Paraguay", "Australia", "Türkiye"],
  E: ["Germany", "Curaçao", "Côte d'Ivoire", "Ecuador"],
  F: ["Netherlands", "Japan", "Sweden", "Tunisia"],
  G: ["Belgium", "Egypt", "Iran", "New Zealand"],
  H: ["Spain", "Cabo Verde", "Saudi Arabia", "Uruguay"],
  I: ["France", "Senegal", "Iraq", "Norway"],
  J: ["Argentina", "Algeria", "Austria", "Jordan"],
  K: ["Portugal", "DR Congo", "Uzbekistan", "Colombia"],
  L: ["England", "Croatia", "Ghana", "Panama"],
};
export const LETTERS = Object.keys(GROUPS);

/* Elo-style strength estimates (approx. June 2026). Rough model, not betting advice. */
export const R = {
  Mexico: 1815, "South Africa": 1630, "South Korea": 1745, Czechia: 1755,
  Canada: 1765, "Bosnia & Herzegovina": 1665, Qatar: 1575, Switzerland: 1855,
  Brazil: 2025, Morocco: 1895, Haiti: 1505, Scotland: 1735,
  "United States": 1795, Paraguay: 1775, Australia: 1715, "Türkiye": 1815,
  Germany: 1955, "Curaçao": 1525, "Côte d'Ivoire": 1745, Ecuador: 1885,
  Netherlands: 1985, Japan: 1885, Sweden: 1755, Tunisia: 1705,
  Belgium: 1945, Egypt: 1755, Iran: 1765, "New Zealand": 1545,
  Spain: 2155, "Cabo Verde": 1555, "Saudi Arabia": 1625, Uruguay: 1905,
  France: 2095, Senegal: 1825, Iraq: 1565, Norway: 1885,
  Argentina: 2115, Algeria: 1785, Austria: 1835, Jordan: 1585,
  Portugal: 2015, "DR Congo": 1705, Uzbekistan: 1685, Colombia: 1925,
  England: 2055, Croatia: 1905, Ghana: 1655, Panama: 1665,
};

export const FLAG = {
  Mexico: "🇲🇽", "South Africa": "🇿🇦", "South Korea": "🇰🇷", Czechia: "🇨🇿",
  Canada: "🇨🇦", "Bosnia & Herzegovina": "🇧🇦", Qatar: "🇶🇦", Switzerland: "🇨🇭",
  Brazil: "🇧🇷", Morocco: "🇲🇦", Haiti: "🇭🇹", Scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  "United States": "🇺🇸", Paraguay: "🇵🇾", Australia: "🇦🇺", "Türkiye": "🇹🇷",
  Germany: "🇩🇪", "Curaçao": "🇨🇼", "Côte d'Ivoire": "🇨🇮", Ecuador: "🇪🇨",
  Netherlands: "🇳🇱", Japan: "🇯🇵", Sweden: "🇸🇪", Tunisia: "🇹🇳",
  Belgium: "🇧🇪", Egypt: "🇪🇬", Iran: "🇮🇷", "New Zealand": "🇳🇿",
  Spain: "🇪🇸", "Cabo Verde": "🇨🇻", "Saudi Arabia": "🇸🇦", Uruguay: "🇺🇾",
  France: "🇫🇷", Senegal: "🇸🇳", Iraq: "🇮🇶", Norway: "🇳🇴",
  Argentina: "🇦🇷", Algeria: "🇩🇿", Austria: "🇦🇹", Jordan: "🇯🇴",
  Portugal: "🇵🇹", "DR Congo": "🇨🇩", Uzbekistan: "🇺🇿", Colombia: "🇨🇴",
  England: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", Croatia: "🇭🇷", Ghana: "🇬🇭", Panama: "🇵🇦",
};

/* Official Round of 32 (FIFA matches 73–88). */
export const R32 = [
  { id: 73, home: { type: "runner", g: "A" }, away: { type: "runner", g: "B" } },
  { id: 74, home: { type: "winner", g: "E" }, away: { type: "third", allowed: ["A", "B", "C", "D", "F"] } },
  { id: 75, home: { type: "winner", g: "F" }, away: { type: "runner", g: "C" } },
  { id: 76, home: { type: "winner", g: "C" }, away: { type: "runner", g: "F" } },
  { id: 77, home: { type: "winner", g: "I" }, away: { type: "third", allowed: ["C", "D", "F", "G", "H"] } },
  { id: 78, home: { type: "runner", g: "E" }, away: { type: "runner", g: "I" } },
  { id: 79, home: { type: "winner", g: "A" }, away: { type: "third", allowed: ["C", "E", "F", "H", "I"] } },
  { id: 80, home: { type: "winner", g: "L" }, away: { type: "third", allowed: ["E", "H", "I", "J", "K"] } },
  { id: 81, home: { type: "winner", g: "D" }, away: { type: "third", allowed: ["B", "E", "F", "I", "J"] } },
  { id: 82, home: { type: "winner", g: "G" }, away: { type: "third", allowed: ["A", "E", "H", "I", "J"] } },
  { id: 83, home: { type: "runner", g: "K" }, away: { type: "runner", g: "L" } },
  { id: 84, home: { type: "winner", g: "H" }, away: { type: "runner", g: "J" } },
  { id: 85, home: { type: "winner", g: "B" }, away: { type: "third", allowed: ["E", "F", "G", "I", "J"] } },
  { id: 86, home: { type: "winner", g: "J" }, away: { type: "runner", g: "H" } },
  { id: 87, home: { type: "winner", g: "K" }, away: { type: "third", allowed: ["D", "E", "I", "J", "L"] } },
  { id: 88, home: { type: "runner", g: "D" }, away: { type: "runner", g: "G" } },
];
export const R16 = [
  [89, 74, 77], [90, 73, 75], [91, 76, 78], [92, 79, 80],
  [93, 83, 84], [94, 81, 82], [95, 86, 88], [96, 85, 87],
];
export const QF = [[97, 89, 90], [98, 93, 94], [99, 91, 92], [100, 95, 96]];
export const SF = [[101, 97, 98], [102, 99, 100]];
export const KO_ORDER = [
  ...R32.map((m) => m.id), ...R16.map((m) => m[0]),
  ...QF.map((m) => m[0]), ...SF.map((m) => m[0]), 103, 104,
];

export function roundOf(id) {
  if (id <= 88) return "r32";
  if (id <= 96) return "r16";
  if (id <= 100) return "qf";
  if (id <= 102) return "sf";
  return id === 103 ? "third" : "final";
}
export const ROUND_NAME = {
  r32: "Round of 32", r16: "Round of 16", qf: "Quarter-final",
  sf: "Semi-final", third: "3rd-place match", final: "Final",
};
export const SCORING = {
  groupPos: [3, 2, 1], thirdAdv: 1,
  ko: { r32: 2, r16: 3, qf: 5, sf: 7, third: 4, final: 10 },
};

export const emptyPicks = () => ({ groupOrder: {}, thirds: [], koPicks: {} });

/* ---------------- probability model ---------------- */
const w = (t) => Math.pow(10, (R[t] || 1600) / 400);
export const pWin = (a, b) => 1 / (1 + Math.pow(10, ((R[b] || 1600) - (R[a] || 1600)) / 400));

export function groupProbs(g, order) {
  const teams = GROUPS[g];
  const total = teams.reduce((s, t) => s + w(t), 0);
  const [o1, o2, o3] = order || [];
  if (!o1) return null;
  const p1 = w(o1) / total;
  let full = p1;
  if (o2) {
    full *= w(o2) / (total - w(o1));
    if (o3) full *= w(o3) / (total - w(o1) - w(o2));
  }
  return { winner: p1, full };
}

export function advChance(letter, thirdsByLetter) {
  const all = LETTERS.map((l) => thirdsByLetter[l]).filter(Boolean);
  if (all.length < 12) return null;
  const sum = all.reduce((s, t) => s + w(t), 0);
  return Math.min(0.97, Math.max(0.03, (8 * w(thirdsByLetter[letter])) / sum));
}

/* ---------------- bracket resolution ---------------- */
export function assignThirds(selected) {
  const slots = R32.filter((m) => m.away.type === "third").map((m) => ({
    match: m.id,
    opts: m.away.allowed.filter((g) => selected.includes(g)),
  }));
  slots.sort((a, b) => a.opts.length - b.opts.length);
  const used = new Set();
  const assign = {};
  const bt = (i) => {
    if (i === slots.length) return true;
    for (const g of slots[i].opts) {
      if (!used.has(g)) {
        used.add(g);
        assign[slots[i].match] = g;
        if (bt(i + 1)) return true;
        used.delete(g);
        delete assign[slots[i].match];
      }
    }
    return false;
  };
  return bt(0) ? assign : null;
}

export function computeBracket(groupOrder, thirds, koPicks) {
  groupOrder = groupOrder || {}; thirds = thirds || []; koPicks = koPicks || {};
  const ord = (g) => groupOrder[g] || [null, null, null];
  const first = (g) => ord(g)[0];
  const second = (g) => ord(g)[1];
  const third = (g) => ord(g)[2];
  const allThirdsSet = LETTERS.every((g) => third(g));
  const thirdAssign = allThirdsSet && thirds.length === 8 ? assignThirds(thirds) : null;

  const teams = {}, labels = {}, eff = {}, losers = {};
  const settle = (id, h, a) => {
    teams[id] = [h, a];
    const pick = koPicks[id];
    if (h && a && (pick === h || pick === a)) {
      eff[id] = pick;
      losers[id] = pick === h ? a : h;
    }
  };

  for (const m of R32) {
    const res = (src) => {
      if (src.type === "winner") return [first(src.g), `Winner Group ${src.g}`];
      if (src.type === "runner") return [second(src.g), `Runner-up Group ${src.g}`];
      const g = thirdAssign ? thirdAssign[m.id] : null;
      return [g ? third(g) : null, g ? `3rd Group ${g}` : `3rd of ${src.allowed.join("/")}`];
    };
    const [h, lh] = res(m.home);
    const [a, la] = res(m.away);
    labels[m.id] = [lh, la];
    settle(m.id, h, a);
  }
  const link = ([id, s1, s2]) => {
    labels[id] = [`Winner M${s1}`, `Winner M${s2}`];
    settle(id, eff[s1] || null, eff[s2] || null);
  };
  R16.forEach(link); QF.forEach(link); SF.forEach(link);
  labels[103] = ["Loser M101", "Loser M102"];
  settle(103, losers[101] || null, losers[102] || null);
  labels[104] = ["Winner M101", "Winner M102"];
  settle(104, eff[101] || null, eff[102] || null);

  const stale = Object.keys(koPicks).filter((id) => {
    const t = teams[id] || [null, null];
    return koPicks[id] && !(koPicks[id] === t[0] || koPicks[id] === t[1]);
  });
  return { teams, labels, eff, losers, stale, thirdAssign };
}

/* ---------------- realism tiers ---------------- */
export function tier(p) {
  if (p >= 0.45) return { k: "fair", label: "Fair-play pick" };
  if (p >= 0.22) return { k: "comp", label: "Competitive call" };
  if (p >= 0.1) return { k: "yellow", label: "Yellow card — bold" };
  return { k: "red", label: "Red card — unrealistic" };
}
export const pct = (p) => (p >= 0.1 ? Math.round(p * 100) + "%" : (p * 100).toFixed(1) + "%");
export function odds(p) {
  if (!p || p <= 0) return "—";
  const inv = 1 / p;
  if (inv < 1e3) return "1 in " + Math.round(inv).toLocaleString("en-US");
  if (inv < 1e6) return "1 in " + (inv / 1e3).toFixed(1) + "K";
  if (inv < 1e9) return "1 in " + (inv / 1e6).toFixed(1) + "M";
  return "1 in " + (inv / 1e9).toFixed(1) + "B";
}

/* Ticket probability + realism warnings */
export function ticketSummary(bets) {
  const { groupOrder, thirds } = bets;
  const B = computeBracket(groupOrder, thirds, bets.koPicks);
  const thirdsByLetter = {};
  LETTERS.forEach((g) => { thirdsByLetter[g] = (groupOrder[g] || [])[2] || null; });
  const groupsDone = LETTERS.filter((g) => (groupOrder[g] || []).filter(Boolean).length === 3).length;

  let p = 1, any = false;
  const warnings = [];
  LETTERS.forEach((g) => {
    const gp = groupProbs(g, groupOrder[g]);
    if (gp && (groupOrder[g] || []).filter(Boolean).length === 3) {
      any = true; p *= gp.full;
      const t = tier(gp.winner);
      if (t.k === "red" || t.k === "yellow")
        warnings.push({ t, text: `${groupOrder[g][0]} winning Group ${g} (${pct(gp.winner)})` });
    }
  });
  if (groupsDone === 12 && (thirds || []).length === 8) {
    thirds.forEach((g) => {
      const a = advChance(g, thirdsByLetter);
      if (a != null) {
        any = true; p *= a;
        const t = tier(a);
        if (t.k === "red" || t.k === "yellow")
          warnings.push({ t, text: `${thirdsByLetter[g]} (3rd, Group ${g}) reaching the round of 32 (${pct(a)})` });
      }
    });
  }
  KO_ORDER.forEach((id) => {
    const pick = B.eff[id];
    if (pick) {
      const [h, a] = B.teams[id];
      const opp = pick === h ? a : h;
      const pw = pWin(pick, opp);
      any = true; p *= pw;
      const t = tier(pw);
      if (t.k === "red" || t.k === "yellow")
        warnings.push({
          t,
          text: `${pick} beating ${opp} in ${id === 104 ? "the Final" : id === 103 ? "the 3rd-place match" : "Match " + id} (${pct(pw)})`,
        });
    }
  });
  return { p: any ? p : null, warnings, bracket: B, groupsDone };
}

/* ---------------- evaluation: bets vs actual results ----------------
   `results` has the same shape as `bets` (groupOrder / thirds / koPicks),
   where koPicks holds the actual winner of each knockout match. */
export function evaluate(bets, results) {
  bets = { ...emptyPicks(), ...bets };
  results = { ...emptyPicks(), ...results };
  const bb = computeBracket(bets.groupOrder, bets.thirds, bets.koPicks);
  const rb = computeBracket(results.groupOrder, results.thirds, results.koPicks);
  const items = [];
  const POS = ["winner", "runner-up", "third place"];

  LETTERS.forEach((g) => {
    for (let pos = 0; pos < 3; pos++) {
      const pick = (bets.groupOrder[g] || [])[pos];
      if (!pick) continue;
      const actual = (results.groupOrder[g] || [])[pos] || null;
      const status = actual ? (actual === pick ? "correct" : "wrong") : "pending";
      items.push({
        cat: "Group stage", desc: `Group ${g} ${POS[pos]}`, pick, actual, status,
        pts: status === "correct" ? SCORING.groupPos[pos] : 0, max: SCORING.groupPos[pos],
      });
    }
  });

  const known = (results.thirds || []).length === 8;
  (bets.thirds || []).forEach((g) => {
    const team = (bets.groupOrder[g] || [])[2];
    const status = known ? (results.thirds.includes(g) ? "correct" : "wrong") : "pending";
    items.push({
      cat: "Best thirds", desc: `3rd of Group ${g} advances`, pick: team || `Group ${g}`,
      actual: known ? (results.thirds.includes(g) ? "advanced" : "eliminated") : null,
      status, pts: status === "correct" ? SCORING.thirdAdv : 0, max: SCORING.thirdAdv,
    });
  });

  KO_ORDER.forEach((id) => {
    const pick = bb.eff[id];
    if (!pick) return;
    const rd = roundOf(id);
    const actualWinner = rb.eff[id] || null;
    const [h, a] = rb.teams[id] || [null, null];
    let status = "pending";
    if (actualWinner) status = actualWinner === pick ? "correct" : "wrong";
    else if (h && a && pick !== h && pick !== a) status = "wrong"; // team never reached this match
    items.push({
      cat: "Knockout", desc: `${ROUND_NAME[rd]} · Match ${id}`, pick,
      actual: actualWinner, status,
      pts: status === "correct" ? SCORING.ko[rd] : 0, max: SCORING.ko[rd],
    });
  });

  const totals = {
    points: items.reduce((s, i) => s + i.pts, 0),
    maxPossible: items.reduce((s, i) => s + (i.status === "wrong" ? 0 : i.max), 0),
    correct: items.filter((i) => i.status === "correct").length,
    wrong: items.filter((i) => i.status === "wrong").length,
    pending: items.filter((i) => i.status === "pending").length,
  };
  return { items, totals };
}
