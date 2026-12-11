import { describe, expect, it } from "vitest";
import { answerPause, decidePause } from "../../src/lou/complexity.js";

describe("complexity pause (CNV-008)", () => {
  const base = { followUpsOpened: 0, threshold: 8, manyGaps: false, alreadyShown: false };
  it("does not pause below the threshold, pauses above it", () => {
    expect(decidePause({ ...base, followUpsOpened: 8 })).toBe("continue");
    expect(decidePause({ ...base, followUpsOpened: 9 })).toBe("pause");
  });
  it("pauses for a report with many gaps even with few follow-ups", () => {
    expect(decidePause({ ...base, manyGaps: true })).toBe("pause");
  });
  it("shows the pause once, not repeatedly", () => {
    expect(decidePause({ ...base, followUpsOpened: 20, alreadyShown: true })).toBe("continue");
  });
  it("yes continues; later moves to left_early, starts the clock and sends the link", () => {
    expect(answerPause("continue", "2026-12-01T10:00:00Z")).toEqual({ stage: "questioning", send_link: false });
    expect(answerPause("later", "2026-12-01T10:00:00Z")).toEqual({ stage: "left_early", left_early_at: "2026-12-01T10:00:00Z", send_link: true });
  });
});
