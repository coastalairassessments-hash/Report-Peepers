import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** question id -> tapped option -> the "You told me ..." sentence (Cory approved drafts 2026-12-10). */
export type ReadBackText = Record<string, Record<string, string>>;

const dataPath = (f: string) => resolve(import.meta.dirname, "../../../../data/rules", f);

export const loadReadBackText = (path = dataPath("lou_readback.json")): ReadBackText => JSON.parse(readFileSync(path, "utf8")) as ReadBackText;

/** One sentence per tapped option. Fails closed on anything unknown. */
export function readBackSentence(questionId: string, taps: string[], text: ReadBackText = loadReadBackText()): string | string[] {
  const q = text[questionId];
  if (!q) throw new Error(`Unknown question: ${questionId}.`);
  const out = taps.map((t) => {
    const s = q[t];
    if (!s) throw new Error(`Unknown answer for ${questionId}: ${t}.`);
    return s;
  });
  return out.length === 1 ? out[0]! : out;
}

/** Several taps on one question read back as one point: one "You told me", the rest joined with semicolons. */
export function joinSentences(sentences: string[]): string {
  const [first, ...rest] = sentences;
  if (first === undefined) return "";
  const tail = rest.map((s) => s.replace(/^You told me /, "").replace(/\.$/, ""));
  return [first.replace(/\.$/, ""), ...tail].join("; ") + ".";
}
