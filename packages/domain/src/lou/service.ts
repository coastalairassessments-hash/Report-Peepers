import { renderEmail, type EmailMessage } from "./emailRender.js";
import * as E from "./engine.js";
import type { PoolQuestion } from "./pool.js";
import type { LouSettings } from "./settings.js";
import type { StatusLine } from "./status.js";
import { visibleQuestions, type TimeChoice } from "./tiers.js";
import type { Layout } from "./layout.js";
import type { Point } from "./readback.js";

/** Ports: what the app plugs real things into. Fakes below are for tests and the demo. */
export interface CaseStore {
  get(id: string): Promise<E.LouCase | undefined>;
  put(c: E.LouCase): Promise<void>;
  all(): Promise<E.LouCase[]>;
  delete(id: string): Promise<void>;
}
export interface EmailPort { send(m: EmailMessage): Promise<void> }

export class MemoryStore implements CaseStore {
  private rows = new Map<string, E.LouCase>();
  async get(id: string) { const r = this.rows.get(id); return r ? structuredClone(r) : undefined; }
  async put(c: E.LouCase) { this.rows.set(c.id, structuredClone(c)); }
  async all() { return [...this.rows.values()].map((r) => structuredClone(r)); }
  async delete(id: string) { this.rows.delete(id); }
}

export class FakeEmail implements EmailPort {
  sent: EmailMessage[] = [];
  failNext = false;
  async send(m: EmailMessage) {
    if (this.failNext) { this.failNext = false; throw new Error("email provider unavailable"); }
    this.sent.push(m);
  }
}

export interface ServiceDeps { store: CaseStore; email: EmailPort; pool: PoolQuestion[]; settings: LouSettings; now: () => string }

/** The homeowner side as one set of calls. A web layer or job runner calls these; nothing here knows about HTTP. */
export class LouService {
  constructor(private d: ServiceDeps) {}

  private async load(id: string) {
    const c = await this.d.store.get(id);
    if (!c) throw new Error(`Unknown case: ${id}.`);
    return c;
  }
  private async save(c: E.LouCase) { await this.d.store.put(c); return c; }

  async open(i: { id: string; name: string; email: string; report: E.ReportInput }) {
    if (await this.d.store.get(i.id)) throw new Error(`Case ${i.id} already exists.`);
    return this.save(E.openCase({ ...i, paid_at: this.d.now() }, this.d.settings));
  }
  async chooseTime(id: string, choice: TimeChoice) { return this.save(E.recordTime(await this.load(id), choice)); }
  async answer(id: string, q: string, picks: string[]) {
    const r = E.recordAnswer(await this.load(id), q, picks, this.d.pool, this.d.settings);
    await this.save(r.case);
    return { pause: r.pause, warm: r.warm };
  }
  async replyToPause(id: string, choice: "continue" | "later") {
    const r = E.replyToPause(await this.load(id), choice, this.d.now());
    await this.save(r.case);
    return { send_link: r.send_link };
  }
  async unsubscribe(id: string) { return this.save(E.unsubscribe(await this.load(id))); }
  async tickCheckin(id: string) { return this.save(E.tickCheckin(await this.load(id))); }
  async addNote(id: string, findingId: string, text: string) {
    const r = E.addFeedbackNote(await this.load(id), { finding_id: findingId, text }, this.d.now());
    await this.save(r.case);
    return { reply: r.reply };
  }
  async confirm(id: string, point: string) { return this.save(E.confirmReadBack(await this.load(id), point)); }
  async fix(id: string, point: string) {
    const r = E.fixReadBack(await this.load(id), point);
    await this.save(r.case);
    return { reask: r.reask, warm: r.warm };
  }
  async leaveEarly(id: string) { return this.save(E.leaveEarly(await this.load(id), this.d.now())); }
  async resume(id: string) { return this.save(E.resume(await this.load(id))); }
  /** Finishing the questions builds the review in one step. */
  async finish(id: string) { return this.save(E.buildReview(E.finishCore(await this.load(id)), this.d.settings)); }
  async markDelivered(id: string) { return this.save(E.deliver(await this.load(id), this.d.now())); }
  async status(id: string): Promise<StatusLine> { return E.status(await this.load(id)); }
  /** Unanswered questions the homeowner may see now, in interview order. */
  async nextQuestions(id: string): Promise<PoolQuestion[]> { return visibleQuestions(this.d.pool, (await this.load(id)).session); }
  /** The read-back points (tap answers only). */
  async readBack(id: string): Promise<Point[]> { return (await this.load(id)).points; }
  /** The finished review, or null until it is built. */
  async review(id: string): Promise<Layout | null> { return (await this.load(id)).review; }

  /**
   * The timer. For each case: work out what is due, send it, and record it only after the send succeeds,
   * so a failed send is tried again next run. One bad case never stops the others.
   */
  async runTimer(): Promise<{ sent: number; failed: { id: string; error: string }[] }> {
    const now = this.d.now();
    let sent = 0;
    const failed: { id: string; error: string }[] = [];
    for (const original of await this.d.store.all()) {
      let cur = original;
      try {
        for (const kind of E.dueFor(cur, now, this.d.settings)) {
          await this.d.email.send(renderEmail(kind, cur, now, this.d.settings));
          cur = E.recordSent(cur, kind, now);
          sent += 1;
          await this.d.store.put(cur);
        }
      } catch (e) {
        failed.push({ id: original.id, error: e instanceof Error ? e.message : String(e) });
      }
    }
    return { sent, failed };
  }

  /** Deletes cases whose delivery is older than retention_days (E-retention; attorney to confirm the period). */
  async purgeExpired(): Promise<{ deleted: string[] }> {
    const cutoff = Date.parse(this.d.now()) - this.d.settings.retention_days * 86_400_000;
    const deleted: string[] = [];
    for (const c of await this.d.store.all()) {
      if (c.delivered_at && Date.parse(c.delivered_at) < cutoff) { await this.d.store.delete(c.id); deleted.push(c.id); }
    }
    return { deleted };
  }
}
