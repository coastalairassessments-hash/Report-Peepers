export interface Term { title: string; what: string; fits: string; ask: string; connects: string }

const FIELDS: [keyof Omit<Term, "title">, string][] = [
  ["what", "What it is:"],
  ["fits", "Where it fits:"],
  ["ask", "You could ask:"],
  ["connects", "How it connects:"],
];

/** Reads the drafted terms from docs/lou_terms.md. A term missing any of its four parts is an error (TRM-001). */
export function parseTerms(md: string): Term[] {
  const terms: Term[] = [];
  for (const sec of md.split(/^## /m).slice(1)) {
    const [head, ...rest] = sec.split("\n");
    const m = head!.match(/^\d+\.\s+(.+?)\s*\((?:APPROVED[^)]*|draft[^)]*|awaiting approval)\)\s*$/i);
    if (!m) continue; // "Dropped" and other notes
    const body = rest.join("\n");
    const t: Record<string, string> = { title: m[1]! };
    for (const [key, label] of FIELDS) {
      const line = body.split("\n").find((l) => l.startsWith(label));
      if (!line) throw new Error(`Term ${m[1]} is missing "${label}".`);
      t[key] = line.slice(label.length).trim().replace(/^"|"$/g, "");
    }
    terms.push(t as unknown as Term);
  }
  return terms;
}
