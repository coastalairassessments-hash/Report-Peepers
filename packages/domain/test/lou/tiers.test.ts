import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { loadLouPool } from "../../src/lou/pool.js";
import { answer, chooseTime, newSession, tierFor, visibleQuestions } from "../../src/lou/tiers.js";

const shipped = loadLouPool();
const small = loadLouPool(resolve(import.meta.dirname, "fixtures/pool_small.json"));
const ids = (qs: { id: string }[]) => qs.map((q) => q.id);

describe("time choice and tiers (TIM-001 to TIM-003)", () => {
  it("before the time choice, shows only the greeting, the check-in and the time question, in order", () => {
    expect(ids(visibleQuestions(shipped, newSession()))).toEqual(["s00a", "s00b", "s00c"]);
  });

  it("maps each choice to its tier", () => {
    expect([tierFor("quick"), tierFor("ten"), tierFor("take_your_time")]).toEqual([1, 2, 3]);
  });

  it("a Quick client never sees a tier 2 or 3 question, and the time question is gone once answered", () => {
    const s = chooseTime(newSession(), "quick");
    const shown = visibleQuestions(shipped, s);
    expect(shown.every((q) => q.tier <= 1)).toBe(true);
    expect(ids(shown)).not.toContain("s00c");
  });

  it("the choice is saved on the session record", () => {
    expect(chooseTime(newSession(), "ten").time_choice).toBe("ten");
  });

  it("raising the choice adds the missing questions without repeating answered ones", () => {
    let s = chooseTime(newSession(), "quick");
    s = answer(s, "s00a", ["OK"]);
    s = answer(s, "s00b", ["Okay"]);
    const before = ids(visibleQuestions(shipped, s));
    const after = ids(visibleQuestions(shipped, chooseTime(s, "take_your_time")));
    expect(after).not.toContain("s00a");
    expect(after).not.toContain("s00b");
    for (const id of before) expect(after).toContain(id);
    expect(after.length).toBeGreaterThan(before.length);
  });

  it("lowering the choice keeps every answer already given", () => {
    let s = chooseTime(newSession(), "take_your_time");
    s = answer(s, "c01", ["A house"]);
    const lowered = chooseTime(s, "quick");
    expect(lowered.answers.c01).toEqual(["A house"]);
    expect(ids(visibleQuestions(shipped, lowered))).not.toContain("c01");
  });

  it("a follow-up appears only after the question that opens it is answered", () => {
    let s = chooseTime(newSession(), "quick");
    expect(ids(visibleQuestions(small, s))).not.toContain("a01a");
    s = answer(s, "a01", ["Yes"]);
    expect(ids(visibleQuestions(small, s))).toContain("a01a");
  });

  it("rejects an unknown time choice and an empty answer", () => {
    expect(() => chooseTime(newSession(), "forever" as never)).toThrow(/time choice/);
    expect(() => answer(newSession(), "s00a", [])).toThrow(/answer/);
  });

  it("does not change the session it was given", () => {
    const s = newSession();
    chooseTime(s, "quick");
    answer(s, "s00a", ["OK"]);
    expect(s).toEqual({ time_choice: null, answers: {} });
  });
});

describe("follow-ups open only on the right answer (shipped pool)", () => {
  const base = () => chooseTime(newSession(), "take_your_time");
  it("a 'no' to a01 keeps its follow-ups hidden; a 'yes' shows them", () => {
    expect(ids(visibleQuestions(shipped, answer(base(), "a01", ["no"])))).not.toContain("a03");
    expect(ids(visibleQuestions(shipped, answer(base(), "a01", ["yes"])))).toContain("a03");
  });
  it("follow-ups stay hidden until the opener is answered", () => {
    expect(ids(visibleQuestions(shipped, base()))).not.toContain("a03");
  });
});
