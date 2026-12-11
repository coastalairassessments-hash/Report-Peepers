import { answerPause, decidePause } from "./complexity.js";
import type { EmailKind } from "./copy.js";
import { buildLayout, type Layout, type LayoutGap, type ReportFacts } from "./layout.js";
import type { PoolQuestion } from "./pool.js";
import { addNote, type Note } from "./feedback.js";
import { confirmPoint, fixPoint, whatYouToldMe, type Point } from "./readback.js";
import { joinSentences, loadReadBackText, readBackSentence, type ReadBackText } from "./readbackText.js";
import { loadWarmTriggers, nextWarm, warmEventsFor } from "./warm.js";
import { selectReportQuestions, type ReportGap } from "./reportQuestions.js";
import { dueEmails, markSent, reopenQuote, type CaseClock } from "./schedule.js";
import type { LouSettings } from "./settings.js";
import { statusLine, type Stage, type StatusLine } from "./status.js";
import { moveTo } from "./stages.js";
import { answer, chooseTime, newSession, visibleQuestions, type LouSession, type TimeChoice } from "./tiers.js";

/** What the report analysis hands the homeowner side: gaps found and facts about the report (synthetic until the gap engine is joined). */
export interface ReportInput { gaps: ReportGap[]; facts: ReportFacts }

export interface LouCase {
  id: string;
  name: string;
  email: string;
  stage: Stage;
  session: LouSession;
  points: Point[];
  report: ReportInput;
  paid_at: string;
  estimate_due_at: string;
  left_early_at: string | null;
  core_done: boolean;
  unsubscribed: boolean;
  checkin_ticked: boolean;
  delivered_at: string | null;
  pause_shown: boolean;
  warm_used: string[];
  sent: string[];
  review: Layout | null;
  notes: Note[];
}

export const openCase = (i: { id: string; name: string; email: string; paid_at: string; report: ReportInput }, s: LouSettings): LouCase => ({
  id: i.id, name: i.name, email: i.email, stage: "paid", session: newSession(), points: [], report: i.report,
  paid_at: i.paid_at, estimate_due_at: new Date(Date.parse(i.paid_at) + s.delivery_estimate_hours * 3_600_000).toISOString(),
  left_early_at: null, core_done: false, unsubscribed: false, checkin_ticked: false, delivered_at: null, pause_shown: false, warm_used: [], sent: [], review: null, notes: [],
});

export const MAX_TYPED = 2000;
export const status = (c: LouCase): StatusLine => statusLine(c.stage);

const go = (c: LouCase, to: Stage): LouCase => ({ ...c, stage: moveTo(c.stage, to) });
const started = (c: LouCase): LouCase => (c.stage === "paid" ? go(c, "questioning") : c);

/** Saving a time choice also starts the conversation. */
export function recordTime(c: LouCase, choice: TimeChoice): LouCase {
  return { ...started(c), session: chooseTime(c.session, choice) };
}

/**
 * Saves one answer. Fails closed on an unknown question or an option the question does not offer.
 * A tap answer becomes a read-back point; typed text is stored verbatim and never read back or sent to a model (E25).
 */
export function recordAnswer(c: LouCase, id: string, picks: string[], pool: PoolQuestion[], s: LouSettings, text: ReadBackText = loadReadBackText()): { case: LouCase; pause: boolean; warm: string | null } {
  const q = pool.find((p) => p.id === id);
  if (!q) throw new Error(`Unknown question: ${id}.`);
  if (q.kind === "tap") {
    if (!q.multi && picks.length > 1) throw new Error(`${id} takes one pick.`);
    for (const p of picks) if (!q.options!.includes(p)) throw new Error(`Unknown answer for ${id}: ${p}.`);
  } else if (picks.length !== 1 || picks[0]!.trim() === "") {
    throw new Error(`${id} takes one typed answer.`);
  } else if (picks[0]!.length > MAX_TYPED) {
    throw new Error(`${id}: typed answers are limited to ${MAX_TYPED} characters.`);
  }
  let next: LouCase = { ...started(c), session: answer(c.session, id, picks) };
  if (q.kind === "tap" && text[id]) {
    const sentence = readBackSentence(id, picks, text);
    const point: Point = { id, text: Array.isArray(sentence) ? joinSentences(sentence) : sentence, source: "tap", status: "pending" };
    next = { ...next, points: [...next.points.filter((p) => p.id !== id), point] };
  }
  const followUps = new Set(pool.flatMap((p) => p.opens ?? []));
  const opened = Object.keys(next.session.answers).filter((k) => followUps.has(k)).length;
  const pause = decidePause({ followUpsOpened: opened, threshold: s.complexity_follow_up_threshold, manyGaps: next.report.gaps.length >= s.many_gaps_threshold, alreadyShown: next.pause_shown }) === "pause";
  const events = warmEventsFor(id, picks, loadWarmTriggers());
  if (next.session.time_choice !== null && !visibleQuestions(pool, next.session).some((p) => p.area === q.area)) events.push("section_done");
  const w = nextWarm(events, next.warm_used);
  if (w) next = { ...next, warm_used: [...next.warm_used, w.event] };
  return { case: pause ? { ...next, pause_shown: true } : next, pause, warm: w?.line ?? null };
}

/** The homeowner's reply to the "few more minutes" pause. */
export function replyToPause(c: LouCase, choice: "continue" | "later", now: string): { case: LouCase; send_link: boolean } {
  const r = answerPause(choice, now);
  return { case: choice === "later" ? leaveEarly(c, now) : c, send_link: r.send_link };
}

export const confirmReadBack = (c: LouCase, id: string): LouCase => ({ ...c, points: confirmPoint(c.points, id) });
/** "Fix this": the point leaves the record and the question comes back. */
export function fixReadBack(c: LouCase, id: string): { case: LouCase; reask: string[]; warm: string | null } {
  const r = fixPoint(c.points, id);
  const answers = { ...c.session.answers };
  for (const q of r.reask) delete answers[q];
  const w = nextWarm(["fix_this"], c.warm_used);
  return { case: { ...c, points: r.points, session: { ...c.session, answers }, warm_used: w ? [...c.warm_used, w.event] : c.warm_used }, reask: r.reask, warm: w?.line ?? null };
}

export const leaveEarly = (c: LouCase, now: string): LouCase => ({ ...go(c, "left_early"), left_early_at: now });
export const resume = (c: LouCase): LouCase => ({ ...go(c, "questioning"), left_early_at: null });
export const finishCore = (c: LouCase): LouCase => ({ ...go(c, "core_done"), core_done: true, left_early_at: null });

/** Builds the review: gaps chosen by time, layout in the specified order, "what you told me" from confirmed taps. */
export function buildReview(c: LouCase, s: LouSettings): LouCase {
  const expectations: string[] = []; // category tags only; filled once tap answers map to report tags (open item)
  const choice: TimeChoice = c.session.time_choice ?? "quick";
  const { asked, not_asked } = selectReportQuestions(c.report.gaps, expectations, choice, s);
  const gaps: LayoutGap[] = [...asked, ...not_asked].map((g) => ({ id: g.id, text: g.text, why: g.why, importance: g.importance }));
  const layout = buildLayout({ gaps, report: c.report.facts }, s);
  const told = whatYouToldMe(c.points);
  const sections = layout.sections.map((sec) => (sec.id === "what_you_told_me" ? { ...sec, intro: told.label, items: told.items } : sec));
  return { ...go(c, "review_ready"), review: { sections } };
}

export const unsubscribe = (c: LouCase): LouCase => ({ ...c, unsubscribed: true });
export const tickCheckin = (c: LouCase): LouCase => ({ ...c, checkin_ticked: true });
/** "Did I get something wrong?" note: typed text kept word for word, never sent to a model (E25). */
export function addFeedbackNote(c: LouCase, i: { finding_id: string; text: string }, now: string): { case: LouCase; reply: string } {
  const r = addNote(c.notes, { ...i, at: now });
  return { case: { ...c, notes: r.notes }, reply: r.reply };
}

export const deliver = (c: LouCase, now: string): LouCase => ({ ...go(c, "delivered"), delivered_at: now });
export const reopenQuoteFor = (c: LouCase, now: string, s: LouSettings) => {
  if (!c.delivered_at) throw new Error("Nothing delivered yet.");
  return reopenQuote(c.delivered_at, now, s);
};

const clock = (c: LouCase): CaseClock => ({
  stage: c.stage, left_early_at: c.left_early_at, core_done: c.core_done, unsubscribed: c.unsubscribed,
  delivered_at: c.delivered_at, estimate_due_at: c.estimate_due_at, checkin_ticked: c.checkin_ticked, sent: c.sent,
});

/** Emails due now for one case (pure). */
export const dueFor = (c: LouCase, now: string, s: LouSettings): EmailKind[] => dueEmails(clock(c), now, s);

/** Records one email as sent. A limited review also moves the case to limited_delivered. Call only after the send succeeded. */
export function recordSent(c: LouCase, kind: EmailKind, now: string): LouCase {
  const cur: LouCase = { ...c, sent: markSent(clock(c), kind).sent };
  return kind === "limited_review" ? { ...go(cur, "limited_delivered"), delivered_at: now } : cur;
}

/** Runs the timer for one case with a synchronous sender. Replays send nothing twice. */
export function tick(c: LouCase, now: string, s: LouSettings, send: (kind: EmailKind) => void): LouCase {
  let cur = c;
  for (const kind of dueFor(c, now, s)) {
    send(kind);
    cur = recordSent(cur, kind, now);
  }
  return cur;
}
