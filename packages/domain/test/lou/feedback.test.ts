import { describe, expect, it } from "vitest";
import { wordingProblems } from "../../src/integrity.js";
import { THANK_YOU_NOTE, addNote, type Note } from "../../src/lou/feedback.js";

describe("Did I get something wrong? (LAY-003)", () => {
  it("saves the note with the finding and returns a plain thank-you", () => {
    const r = addNote([], { finding_id: "f12", text: "The attic was not inspected, I was there.", at: "2026-12-01T10:00:00Z" });
    expect(r.notes).toEqual([{ finding_id: "f12", text: "The attic was not inspected, I was there.", at: "2026-12-01T10:00:00Z", source: "typed" }]);
    expect(r.reply).toBe(THANK_YOU_NOTE);
    expect(wordingProblems(THANK_YOU_NOTE)).toEqual([]);
  });
  it("changes nothing else: the notes list is the only thing that grows", () => {
    const before: Note[] = [{ finding_id: "f1", text: "a", at: "t", source: "typed" }];
    const frozen = JSON.stringify(before);
    const r = addNote(before, { finding_id: "f2", text: "b", at: "t2" });
    expect(JSON.stringify(before)).toBe(frozen);
    expect(r.notes).toHaveLength(2);
  });
  it("stores the text word for word and rejects an empty note or a missing finding", () => {
    expect(addNote([], { finding_id: "f1", text: "  keep   spacing ", at: "t" }).notes[0]!.text).toBe("  keep   spacing ");
    expect(() => addNote([], { finding_id: "f1", text: "   ", at: "t" })).toThrow(/note/);
    expect(() => addNote([], { finding_id: "", text: "x", at: "t" })).toThrow(/finding/);
  });
});
