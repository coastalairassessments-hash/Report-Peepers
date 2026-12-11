import { newDb } from "pg-mem";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../../src/lou/service.js";
import { PgCaseStore } from "../../src/lou/pgStore.js";
import { sample, storeContract } from "./helpers/storeContract.js";

const migration = readFileSync(resolve(import.meta.dirname, "../../../../db/migrations/001_lou_cases.sql"), "utf8");
async function pg(retentionDays = 730) {
  const db = newDb();
  db.public.none(migration);
  const { Pool } = db.adapters.createPg();
  const pool = new Pool();
  return { store: new PgCaseStore(pool, retentionDays), pool };
}

storeContract("MemoryStore", () => new MemoryStore());
storeContract("PgCaseStore (pg-mem)", async () => (await pg()).store);

describe("PgCaseStore specifics", () => {
  it("sets delete_after when a case is delivered and clears it otherwise", async () => {
    const { store, pool } = await pg(730);
    await store.put(sample("x", { stage: "delivered", delivered_at: "2026-12-10T12:00:00.000Z" }));
    await store.put(sample("y"));
    const rows = (await pool.query("select id, delete_after from lou_cases order by id")).rows;
    expect(new Date(rows[0].delete_after).toISOString()).toBe("2028-12-09T12:00:00.000Z");
    expect(rows[1].delete_after).toBeNull();
  });
  it("uses parameters, so hostile text in any field is just data", async () => {
    const { store } = await pg();
    await store.put(sample("h", { email: "x'); delete from lou_cases;--@example.test" }));
    expect((await store.all()).length).toBe(1);
  });
  it("rejects a stage the table does not allow", async () => {
    const { store } = await pg();
    await expect(store.put(sample("z", { stage: "nonsense" as never }))).rejects.toThrow();
  });
});
