# World Cup 2026 · Bet Builder

Self-hosted bracket-prediction app for the 2026 FIFA World Cup (48 teams, real groups
from the December 2025 draw and March 2026 playoffs, official FIFA knockout structure).

- Bets are saved to **SQLite** (survives container restarts via a Docker volume)
- **Consistency by construction** — knockout matches only offer the teams your earlier
  picks actually send there, so contradictory bets are impossible
- **Realism engine** — every pick gets an Elo-based win probability and a referee-card
  rating (fair play / competitive / yellow card / red card)
- **Live check** — as the tournament progresses, your bets are marked ✓/✗ with a points
  score, either via manual result entry or auto-sync from football-data.org
- **PDF export** of your whole ticket including hit/miss status

## Quick start

```bash
docker compose up -d --build
```

Open http://localhost:3000 — that's it. Data lives in the `wc26-data` volume.

## Live results

Two options:

1. **Manual** (no setup): Live check tab → "Enter results manually" → fill in actual
   group standings and match winners the same way you entered bets.
2. **Auto-sync**: get a free API key at https://www.football-data.org/client/register
   and start with:

   ```bash
   FOOTBALL_DATA_API_KEY=your_key docker compose up -d --build
   ```

   The server then syncs every 6 hours (configurable via `AUTO_SYNC_HOURS`) and on the
   "Sync results now" button. A sync overwrites manually entered results.

## Typical flow

1. Fill in groups → best thirds → knockout (or hit **Auto-fill favorites** and tweak)
2. **Lock ticket** on the My-ticket tab before kickoff — bets freeze, results stay editable
3. Watch the **Live check** tab fill with ✓/✗ and points as matches finish
4. **Download ticket as PDF** any time — it includes current hit/miss status

## Scoring

| Bet | Points |
|---|---|
| Group winner / runner-up / third (exact position) | 3 / 2 / 1 |
| Third-placed team advances | 1 |
| Round of 32 / 16 / QF / SF winner | 2 / 3 / 5 / 7 |
| 3rd-place match / Final winner | 4 / 10 |

Maximum: 184 points.

## Without Docker

```bash
npm install
npm run dev     # builds frontend + starts server on :3000
```

## API

| Route | Method | Purpose |
|---|---|---|
| `/api/state` | GET | bets, results, lock state, evaluation |
| `/api/bets` | PUT | save bets (409 when locked) |
| `/api/results` | PUT | save actual results manually |
| `/api/lock` | POST | `{"locked": true\|false}` |
| `/api/sync` | POST | pull results from football-data.org |
| `/api/pdf` | GET | ticket as PDF |

## Notes

- Win probabilities come from a simple Elo-style model with estimated June-2026 team
  strengths (`shared/model.js`, `R` map) — tweak them to your taste. Rough guide, not
  betting advice.
- Third-place bracket slots follow FIFA's allowed-group lists. Where FIFA's Annex C
  permits several arrangements for a given set of advancing thirds, the app uses one
  valid arrangement, so the matchup shown can occasionally differ from FIFA's exact
  assignment while still respecting all constraints.
- Single-user by design. Put it behind your reverse proxy (Traefik etc.) if you expose it.
