// Run: npm run demo:lou   (synthetic data only; sends nothing, charges nothing, contacts no one)
import { loadEmails } from "../src/lou/copy.js";
import * as E from "../src/lou/engine.js";
import { loadLouPool } from "../src/lou/pool.js";
import { loadLouSettings } from "../src/lou/settings.js";
import { visibleQuestions } from "../src/lou/tiers.js";

const S = loadLouSettings();
const pool = loadLouPool();
const emails = loadEmails();
const at = (h: number) => new Date(Date.parse("2026-12-10T12:00:00Z") + h * 3_600_000).toISOString();
const line = (t = "") => console.log(t);
const head = (t: string) => { line(); line(`== ${t}`); };

let c = E.openCase({
  id: "demo-1", name: "Pat", email: "pat@example.test", paid_at: at(0),
  report: {
    gaps: [
      { id: "g1", text: "Why were no attic moisture readings recorded?", why: "The report lists readings for two rooms only.", tags: ["tools_used"], importance: 9 },
      { id: "g2", text: "Which areas could not be reached, and why?", why: "The report does not say.", tags: ["access_limits"], importance: 7 },
      { id: "g3", text: "Was an outdoor sample taken to compare with the indoor ones?", why: "Indoor samples appear without a comparison.", tags: ["sampling"], importance: 6 },
    ],
    facts: { states_credentials: false, states_basis: true, mentions_medical: false, health_statements: [] },
  },
}, S);

head("1. Paid");
line(`Status: ${E.status(c)}`);

head("2. Lou opens, Pat picks 10 minutes");
c = E.recordTime(c, "ten");
line(`Status: ${E.status(c)}`);

head("3. Pat answers (taps), Lou asks follow-ups only when they apply");
const script: [string, string[]][] = [["a01", ["yes"]], ["a04", ["The attic and the crawlspace, I think."]], ["r05", ["worse"]], ["r01", ["A smell", "A stain"]], ["m04", ["no"]]];
for (const [id, picks] of script) {
  const q = pool.find((p) => p.id === id)!;
  const r = E.recordAnswer(c, id, picks, pool, S);
  c = r.case;
  line(`Lou: ${q.text}`);
  line(`Pat: ${picks.join(" + ")}`);
}
line(`Questions still available to Pat at this tier: ${visibleQuestions(pool, c.session).length}`);

head("4. Read-back (taps only; typed words are never read back)");
for (const p of c.points) { line(`  ${p.text}`); c = E.confirmReadBack(c, p.id); }
c = E.fixReadBack(c, "m04").case;
line("Pat taps 'fix this' on the moisture-meter line; Lou asks it again.");
c = E.recordAnswer(c, "m04", ["yes"], pool, S).case;
c = E.confirmReadBack(c, "m04");

head("5. Pat finishes; Lou builds the review");
c = E.buildReview(E.finishCore(c), S);
for (const sec of c.review!.sections) {
  if (sec.items.length === 0 && !sec.intro) continue;
  line(`\n${sec.title}${sec.notice ? ` (${sec.notice})` : ""}`);
  for (const it of sec.items) line(`  - ${it.text}`);
}

head("6. The timer sends the delivery email once");
const out: string[] = [];
c = E.tick(c, at(1), S, (k) => out.push(k));
c = E.tick(c, at(1), S, (k) => out.push(k));
line(`Sent: ${out.join(", ")}`);
line(`Subject: ${emails.delivery.subject}`);
c = E.deliver(c, at(1));
line(`Status: ${E.status(c)}`);

head("7. Reopen quote");
line(`Day 5:  ${JSON.stringify(E.reopenQuoteFor(c, at(5 * 24), S))}`);
line(`Day 40: ${JSON.stringify(E.reopenQuoteFor(c, at(40 * 24), S))}`);

head("8. A second homeowner leaves early and goes quiet");
let d = E.openCase({ id: "demo-2", name: "Sam", email: "sam@example.test", paid_at: at(0), report: c.report }, S);
d = E.recordAnswer(E.recordTime(d, "quick"), "r05", ["same"], pool, S).case;
d = E.leaveEarly(d, at(2));
const sent: string[] = [];
for (const day of [3, 10, 25, 33]) d = E.tick(d, at(2 + day * 24), S, (k) => sent.push(`day ${day}: ${k}`));
sent.forEach((x) => line(`  ${x}`));
line(`Final status: ${E.status(d)} (${d.stage})`);
