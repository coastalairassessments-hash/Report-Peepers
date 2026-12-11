import type { LouCase } from "./engine.js";
import type { CaseStore } from "./service.js";

/** The only thing the store needs from a database client. A `pg` Pool or Client satisfies it. */
export interface Queryable { query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }

const iso = (v: unknown): string | null => (v === null || v === undefined ? null : new Date(v as string | Date).toISOString());
const DAY = 86_400_000;

/** Postgres CaseStore (db/migrations/001_lou_cases.sql). Every value goes in as a parameter, never into the SQL text. */
export class PgCaseStore implements CaseStore {
  constructor(private db: Queryable, private retentionDays: number) {}

  async get(id: string): Promise<LouCase | undefined> {
    const r = await this.db.query("select * from lou_cases where id = $1", [id]);
    return r.rows[0] ? this.fromRow(r.rows[0]) : undefined;
  }

  async all(): Promise<LouCase[]> {
    return (await this.db.query("select * from lou_cases order by created_at, id")).rows.map((r) => this.fromRow(r));
  }

  async put(c: LouCase): Promise<void> {
    const deleteAfter = c.delivered_at ? new Date(Date.parse(c.delivered_at) + this.retentionDays * DAY).toISOString() : null;
    await this.db.query(
      `insert into lou_cases (id, name, email, stage, session, points, report, paid_at, estimate_due_at, left_early_at, core_done, unsubscribed, checkin_ticked, delivered_at, pause_shown, warm_used, sent, review, notes, delete_after, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20, now())
       on conflict (id) do update set name=$2, email=$3, stage=$4, session=$5, points=$6, report=$7, paid_at=$8, estimate_due_at=$9, left_early_at=$10, core_done=$11, unsubscribed=$12, checkin_ticked=$13, delivered_at=$14, pause_shown=$15, warm_used=$16, sent=$17, review=$18, notes=$19, delete_after=$20, updated_at=now()`,
      [c.id, c.name, c.email, c.stage, JSON.stringify(c.session), JSON.stringify(c.points), JSON.stringify(c.report), c.paid_at, c.estimate_due_at, c.left_early_at, c.core_done, c.unsubscribed, c.checkin_ticked, c.delivered_at, c.pause_shown, c.warm_used, c.sent, c.review === null ? null : JSON.stringify(c.review), JSON.stringify(c.notes), deleteAfter],
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.query("delete from lou_cases where id = $1", [id]);
  }

  private fromRow(r: Record<string, unknown>): LouCase {
    const j = <T>(v: unknown): T => (typeof v === "string" ? (JSON.parse(v) as T) : (v as T));
    return {
      id: r.id as string, name: r.name as string, email: r.email as string, stage: r.stage as LouCase["stage"],
      session: j(r.session), points: j(r.points), report: j(r.report),
      paid_at: iso(r.paid_at)!, estimate_due_at: iso(r.estimate_due_at)!, left_early_at: iso(r.left_early_at),
      core_done: r.core_done as boolean, unsubscribed: r.unsubscribed as boolean, checkin_ticked: r.checkin_ticked as boolean,
      delivered_at: iso(r.delivered_at), pause_shown: r.pause_shown as boolean, warm_used: r.warm_used as string[], sent: r.sent as string[],
      review: r.review === null ? null : j(r.review), notes: j(r.notes),
    };
  }
}
