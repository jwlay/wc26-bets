/* Optional live-results sync via football-data.org (free API key, competition "WC").
   Pulls group standings and finished knockout matches and converts them into the
   app's results format. Manual entry in the UI works without this. */

import { LETTERS, R32, R16, QF, SF, computeBracket } from "../shared/model.js";

const API = "https://api.football-data.org/v4";

/* football-data.org team names -> our names */
const NAME_MAP = {
  "Korea Republic": "South Korea", "South Korea": "South Korea",
  "Czech Republic": "Czechia", Czechia: "Czechia",
  "Bosnia and Herzegovina": "Bosnia & Herzegovina",
  "Ivory Coast": "Côte d'Ivoire", "Cote d'Ivoire": "Côte d'Ivoire",
  "Côte d’Ivoire": "Côte d'Ivoire",
  "Cape Verde Islands": "Cabo Verde", "Cape Verde": "Cabo Verde",
  Turkey: "Türkiye", "Türkiye": "Türkiye",
  USA: "United States", "United States of America": "United States",
  "Congo DR": "DR Congo", "DR Congo": "DR Congo",
  Curacao: "Curaçao", "Curaçao": "Curaçao",
  "IR Iran": "Iran",
};
const norm = (name) => NAME_MAP[name] || name;

const STAGE_ROUNDS = {
  LAST_32: R32.map((m) => m.id),
  LAST_16: R16.map((m) => m[0]),
  QUARTER_FINALS: QF.map((m) => m[0]),
  SEMI_FINALS: SF.map((m) => m[0]),
  THIRD_PLACE: [103], THIRD_PLACE_PLAYOFF: [103],
  FINAL: [104],
};

export async function runSync(apiKey) {
  if (!apiKey) throw new Error("FOOTBALL_DATA_API_KEY is not set — enter results manually instead.");
  const get = async (p) => {
    const r = await fetch(API + p, { headers: { "X-Auth-Token": apiKey } });
    if (!r.ok) throw new Error(`football-data.org responded ${r.status} for ${p}`);
    return r.json();
  };

  /* Group standings -> finished group orders + best thirds */
  const standings = await get("/competitions/WC/standings");
  const groupOrder = {};
  const tableByGroup = {};
  for (const s of standings.standings || []) {
    if (s.type !== "TOTAL" || !s.group) continue;
    const letter = s.group.replace("GROUP_", "");
    if (!LETTERS.includes(letter)) continue;
    tableByGroup[letter] = s.table;
    const finished = s.table.length === 4 && s.table.every((row) => row.playedGames >= 3);
    if (finished) groupOrder[letter] = s.table.slice(0, 3).map((row) => norm(row.team.name));
  }

  let thirds = [];
  if (LETTERS.every((l) => groupOrder[l])) {
    const rows = LETTERS.map((l) => ({ l, r: tableByGroup[l][2] }));
    rows.sort(
      (a, b) =>
        b.r.points - a.r.points ||
        b.r.goalDifference - a.r.goalDifference ||
        b.r.goalsFor - a.r.goalsFor
    );
    thirds = rows.slice(0, 8).map((x) => x.l);
  }

  /* Finished knockout matches -> winners, mapped onto our match ids by
     resolving the actual bracket progressively and matching team pairs. */
  const md = await get("/competitions/WC/matches");
  const finished = (md.matches || []).filter(
    (m) => m.status === "FINISHED" && m.stage !== "GROUP_STAGE"
  );
  const koPicks = {};
  let changed = true;
  while (changed) {
    changed = false;
    const rb = computeBracket(groupOrder, thirds, koPicks);
    for (const m of finished) {
      const ids = STAGE_ROUNDS[m.stage] || [];
      const h = norm(m.homeTeam?.name || "");
      const a = norm(m.awayTeam?.name || "");
      const winner =
        m.score?.winner === "HOME_TEAM" ? h : m.score?.winner === "AWAY_TEAM" ? a : null;
      if (!winner) continue;
      for (const id of ids) {
        if (koPicks[id]) continue;
        const t = rb.teams[id];
        if (t && ((t[0] === h && t[1] === a) || (t[0] === a && t[1] === h))) {
          koPicks[id] = winner;
          changed = true;
        }
      }
    }
  }

  return {
    groupOrder, thirds, koPicks,
    syncedAt: new Date().toISOString(),
    note: `Synced ${Object.keys(groupOrder).length}/12 finished groups, ${Object.keys(koPicks).length} knockout results.`,
  };
}
