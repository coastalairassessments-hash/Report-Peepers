import { describe, expect, it } from "vitest";
import { confirmPoint, fixPoint, pickReadBack, whatYouToldMe, type Point } from "../../src/lou/readback.js";

const pt = (id: string, over: Partial<Point> = {}): Point => ({ id, text: `You told me ${id}.`, source: "tap", status: "pending", ...over });

describe("read-back and What you told me (RBK-001, RBK-002)", () => {
  it("picks about six points, tap answers only, in the order given", () => {
    const pts = ["a", "b", "c", "d", "e", "f", "g", "h"].map((i) => pt(i));
    pts.splice(1, 0, pt("typed1", { source: "typed" }));
    expect(pickReadBack(pts, 6).map((p) => p.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  it("an unconfirmed point never reaches the review", () => {
    const pts = [pt("a"), pt("b"), pt("c")];
    const confirmed = confirmPoint(pts, "a");
    expect(whatYouToldMe(confirmed).items.map((i) => i.id)).toEqual(["a"]);
  });
  it("Fix this takes the point out and asks the question again", () => {
    const r = fixPoint(confirmPoint([pt("a")], "a"), "a");
    expect(r.points[0]!.status).toBe("needs_reask");
    expect(r.reask).toEqual(["a"]);
    expect(whatYouToldMe(r.points).items).toEqual([]);
  });
  it("typed text never appears in the review, and the label is present", () => {
    const pts = confirmPoint([pt("a"), pt("t", { source: "typed", text: "My neighbor said the inspector is a crook" })], "t");
    const out = whatYouToldMe(confirmPoint(pts, "a"));
    expect(JSON.stringify(out)).not.toMatch(/crook/);
    expect(out.label).toBe("Your recollection");
  });
  it("refuses to confirm an unknown point", () => {
    expect(() => confirmPoint([pt("a")], "zz")).toThrow(/point/);
  });
});
