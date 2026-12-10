import { describe, expect, it } from "vitest";
import { STAGES, statusLine } from "../../src/lou/status.js";

describe("status line (STA-002)", () => {
  it("every stage maps to exactly one of the four values, never empty", () => {
    const allowed = new Set(["Received", "Reading", "Waiting on you", "Ready"]);
    for (const s of STAGES) expect(allowed.has(statusLine(s)), s).toBe(true);
  });
  it("maps the stages the spec names", () => {
    expect(statusLine("paid")).toBe("Received");
    expect(statusLine("review_ready")).toBe("Reading");
    expect(statusLine("left_early")).toBe("Waiting on you");
    expect(statusLine("delivered")).toBe("Ready");
    expect(statusLine("limited_delivered")).toBe("Ready");
  });
  it("throws on an unknown stage instead of showing a blank", () => {
    expect(() => statusLine("nonsense" as never)).toThrow(/stage/);
  });
});
