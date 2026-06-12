import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getJSON, setJSON } from "./db.js";
import { runSync } from "./sync.js";
import { ticketPdf } from "./pdf.js";
import { emptyPicks, evaluate, ticketSummary } from "../shared/model.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.FOOTBALL_DATA_API_KEY || "";
const AUTO_SYNC_HOURS = Number(process.env.AUTO_SYNC_HOURS ?? (API_KEY ? 6 : 0));

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

const cleanPicks = (b) => ({
  groupOrder: b?.groupOrder && typeof b.groupOrder === "object" ? b.groupOrder : {},
  thirds: Array.isArray(b?.thirds) ? b.thirds.slice(0, 12) : [],
  koPicks: b?.koPicks && typeof b.koPicks === "object" ? b.koPicks : {},
});

app.get("/api/state", (req, res) => {
  const bets = getJSON("bets", emptyPicks());
  const results = getJSON("results", emptyPicks());
  res.json({
    bets, results,
    locked: getJSON("locked", false),
    lastSync: getJSON("lastSync", null),
    syncAvailable: Boolean(API_KEY),
    evaluation: evaluate(bets, results),
  });
});

app.put("/api/bets", (req, res) => {
  if (getJSON("locked", false)) return res.status(409).json({ error: "Ticket is locked. Unlock it first." });
  setJSON("bets", cleanPicks(req.body));
  res.json({ ok: true });
});

app.put("/api/results", (req, res) => {
  setJSON("results", cleanPicks(req.body));
  res.json({ ok: true });
});

app.post("/api/lock", (req, res) => {
  setJSON("locked", Boolean(req.body?.locked));
  res.json({ ok: true, locked: Boolean(req.body?.locked) });
});

app.post("/api/sync", async (req, res) => {
  try {
    const r = await runSync(API_KEY);
    setJSON("results", { groupOrder: r.groupOrder, thirds: r.thirds, koPicks: r.koPicks });
    setJSON("lastSync", { at: r.syncedAt, note: r.note });
    res.json({ ok: true, lastSync: { at: r.syncedAt, note: r.note } });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

app.get("/api/pdf", (req, res) => {
  const bets = getJSON("bets", emptyPicks());
  const results = getJSON("results", emptyPicks());
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'attachment; filename="wc26-ticket.pdf"');
  ticketPdf(bets, results, res);
});

app.get("/api/summary", (req, res) => {
  res.json(ticketSummary(getJSON("bets", emptyPicks())));
});

app.listen(PORT, () => console.log(`WC26 bet builder on http://localhost:${PORT}`));

if (AUTO_SYNC_HOURS > 0 && API_KEY) {
  const tick = async () => {
    try {
      const r = await runSync(API_KEY);
      setJSON("results", { groupOrder: r.groupOrder, thirds: r.thirds, koPicks: r.koPicks });
      setJSON("lastSync", { at: r.syncedAt, note: r.note });
      console.log("Auto-sync:", r.note);
    } catch (e) {
      console.warn("Auto-sync failed:", e.message);
    }
  };
  tick();
  setInterval(tick, AUTO_SYNC_HOURS * 3600 * 1000);
}
