import PDFDocument from "pdfkit";
import {
  LETTERS, KO_ORDER, roundOf, ROUND_NAME,
  ticketSummary, evaluate, odds, pct, groupProbs, pWin, tier,
} from "../shared/model.js";

const GREEN = "#0E6B3F", INK = "#182420", DIM = "#5C6B62",
  RED = "#DA2C43", YELLOW = "#B8900A", LINE = "#D8DED4";

const MARK = { correct: "[OK]", wrong: "[X]", pending: "[..]" };
const MARK_COLOR = { correct: GREEN, wrong: RED, pending: DIM };

export function ticketPdf(bets, results, res) {
  const doc = new PDFDocument({ size: "A4", margin: 46, bufferPages: true });
  doc.pipe(res);

  const sum = ticketSummary(bets);
  const ev = evaluate(bets, results);
  const B = sum.bracket;
  const W = doc.page.width - 92;

  const rule = (gap = 8) => {
    doc.moveDown(0.4);
    doc.moveTo(46, doc.y).lineTo(46 + W, doc.y).strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(gap / 12);
  };
  const ensure = (h) => { if (doc.y + h > doc.page.height - 60) doc.addPage(); };

  /* header */
  doc.rect(0, 0, doc.page.width, 86).fill(GREEN);
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(20)
    .text("WORLD CUP 2026 — MY TICKET", 46, 26);
  doc.font("Helvetica").fontSize(9).fillColor("#CFE8DA")
    .text("United States · Canada · Mexico — June 11 to July 19, 2026", 46, 52);
  doc.fontSize(9).fillColor("#FFFFFF")
    .text(`Full-ticket probability: ${odds(sum.p)}   ·   Generated ${new Date().toISOString().slice(0, 10)}`, 46, 66);
  doc.y = 104;

  /* score */
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(13).text("Scoreboard");
  doc.font("Helvetica").fontSize(10).fillColor(INK).text(
    `${ev.totals.points} points so far  ·  ${ev.totals.correct} correct  ·  ${ev.totals.wrong} wrong  ·  ${ev.totals.pending} pending  ·  ${ev.totals.maxPossible} still reachable`
  );
  rule();

  /* podium */
  const champ = B.eff[104];
  const runnerUp = champ && B.teams[104] ? B.teams[104].find((t) => t && t !== champ) : null;
  doc.font("Helvetica-Bold").fontSize(13).text("My podium");
  doc.font("Helvetica").fontSize(10);
  doc.text(`Champion:    ${champ || "not decided"}`);
  doc.text(`Runner-up:   ${runnerUp || "not decided"}`);
  doc.text(`Third place: ${B.eff[103] || "not decided"}`);
  rule();

  /* groups */
  doc.font("Helvetica-Bold").fontSize(13).text("Group stage picks");
  doc.moveDown(0.2);
  const col = W / 2;
  let colX = 46, startY = doc.y;
  LETTERS.forEach((g, i) => {
    if (i === 6) { colX = 46 + col; doc.y = startY; }
    const ord = (bets.groupOrder || {})[g] || [];
    const gp = groupProbs(g, ord);
    const actual = (results.groupOrder || {})[g] || [];
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(GREEN)
      .text(`Group ${g}`, colX, doc.y, { width: col - 16 });
    ["1st", "2nd", "3rd"].forEach((lbl, p) => {
      const pick = ord[p];
      const st = pick ? (actual[p] ? (actual[p] === pick ? "correct" : "wrong") : "pending") : null;
      doc.font("Helvetica").fontSize(9).fillColor(st ? MARK_COLOR[st] : DIM).text(
        pick
          ? `${MARK[st]} ${lbl} ${pick}${st === "wrong" ? ` (was ${actual[p]})` : ""}`
          : `      ${lbl} —`,
        colX + 6, doc.y, { width: col - 22 }
      );
    });
    if (gp) doc.fontSize(8).fillColor(DIM)
      .text(`winner ${pct(gp.winner)} · exact order ${pct(gp.full)}`, colX + 6, doc.y, { width: col - 22 });
    doc.moveDown(0.35);
  });
  doc.x = 46;
  doc.y = Math.max(doc.y, startY);
  rule();

  /* thirds */
  ensure(70);
  doc.font("Helvetica-Bold").fontSize(13).fillColor(INK).text("Best third-placed teams (eight advance)");
  doc.font("Helvetica").fontSize(9.5);
  if ((bets.thirds || []).length) {
    const known = (results.thirds || []).length === 8;
    bets.thirds.forEach((g) => {
      const team = ((bets.groupOrder || {})[g] || [])[2] || `Group ${g}`;
      const st = known ? (results.thirds.includes(g) ? "correct" : "wrong") : "pending";
      doc.fillColor(MARK_COLOR[st]).text(`${MARK[st]} ${team} (3rd, Group ${g})`);
    });
  } else doc.fillColor(DIM).text("No selection yet.");
  rule();

  /* knockout */
  ensure(60);
  doc.font("Helvetica-Bold").fontSize(13).fillColor(INK).text("Knockout picks");
  let lastRound = null;
  KO_ORDER.forEach((id) => {
    const pick = B.eff[id];
    if (!pick) return;
    ensure(26);
    const rd = roundOf(id);
    if (rd !== lastRound) {
      lastRound = rd;
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").fontSize(10).fillColor(GREEN).text(ROUND_NAME[rd]);
    }
    const [h, a] = B.teams[id];
    const opp = pick === h ? a : h;
    const item = ev.items.find((x) => x.cat === "Knockout" && x.desc.endsWith(`Match ${id}`));
    const st = item ? item.status : "pending";
    const t = tier(pWin(pick, opp));
    doc.font("Helvetica").fontSize(9).fillColor(MARK_COLOR[st]).text(
      `${MARK[st]} M${id}: ${pick} over ${opp}  ·  ${pct(pWin(pick, opp))}` +
      (t.k === "red" || t.k === "yellow" ? `  ·  ${t.label}` : "") +
      (st === "wrong" && item && item.actual ? `  (actual: ${item.actual})` : "")
    );
  });
  rule();

  /* warnings */
  if (sum.warnings.length) {
    ensure(50);
    doc.font("Helvetica-Bold").fontSize(13).fillColor(INK).text("The referee would like a word");
    doc.font("Helvetica").fontSize(9);
    sum.warnings.forEach((wn) =>
      doc.fillColor(wn.t.k === "red" ? RED : YELLOW).text(`${wn.t.k === "red" ? "[RED]" : "[YEL]"} ${wn.text}`)
    );
  }

  doc.moveDown(1);
  doc.font("Helvetica").fontSize(7.5).fillColor(DIM).text(
    "Probabilities from a simple Elo-style model (June 2026 estimates) — a rough guide, not betting advice. " +
    "Third-place bracket slots follow FIFA's allowed-group lists; where several arrangements are possible, one valid arrangement is used."
  );
  doc.end();
}
