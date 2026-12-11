import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openCase } from "../../src/lou/engine.js";
import { loadLouSettings } from "../../src/lou/settings.js";

const sql = readFileSync(resolve(import.meta.dirname, "../../../../db/migrations/001_lou_cases.sql"), "utf8");
const body = /create table lou_cases \(([\s\S]*?)\n\);/i.exec(sql)?.[1] ?? "";
const columns = body.split("\n").map((l) => /^\s*([a-z_]+)\s/.exec(l)?.[1]).filter((x): x is string => !!x && x !== "primary" && x !== "constraint");

describe("database schema for the homeowner side", () => {
  const c = openCase({ id: "x", name: "n", email: "e@example.test", paid_at: "2026-12-10T12:00:00Z", report: { gaps: [], facts: { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: [] } } }, loadLouSettings());
  it("has a column for every field of a case", () => {
    for (const k of Object.keys(c)) expect(columns, `column for ${k}`).toContain(k);
  });
  it("only has columns the case knows about, plus bookkeeping", () => {
    const extra = columns.filter((x) => !(x in c));
    expect(extra.sort()).toEqual(["created_at", "delete_after", "updated_at"]);
  });
  it("limits stage to the nine allowed values", () => {
    for (const s of ["paid", "questioning", "left_early", "core_done", "review_ready", "delivered", "limited_delivered", "reopened", "closed"]) expect(sql).toContain(`'${s}'`);
  });
  it("sets a deletion date for the retention rule and never stores payment card data", () => {
    expect(sql).toMatch(/delete_after/);
    expect(sql).not.toMatch(/card_number|cvv|pan\b/i);
  });
});
