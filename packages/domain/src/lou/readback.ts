export interface Point { id: string; text: string; source: "tap" | "typed"; status: "pending" | "confirmed" | "needs_reask" }
export interface ToldMe { label: string; items: { id: string; text: string }[] }

/** About six points, from tap answers only (typed text is never read back, E25). */
export function pickReadBack(points: Point[], max = 6): Point[] {
  return points.filter((p) => p.source === "tap").slice(0, max);
}

const known = (points: Point[], id: string) => { if (!points.some((p) => p.id === id)) throw new Error(`Unknown point: ${id}.`); };

export function confirmPoint(points: Point[], id: string): Point[] {
  known(points, id);
  return points.map((p) => (p.id === id ? { ...p, status: "confirmed" as const } : p));
}

/** "Fix this": the point leaves the record and its question is asked again. */
export function fixPoint(points: Point[], id: string): { points: Point[]; reask: string[] } {
  known(points, id);
  return { points: points.map((p) => (p.id === id ? { ...p, status: "needs_reask" as const } : p)), reask: [id] };
}

/** The review's "What you told me": confirmed tap points only, labeled as the client's recollection (E35). */
export function whatYouToldMe(points: Point[]): ToldMe {
  return { label: "Your recollection", items: points.filter((p) => p.status === "confirmed" && p.source === "tap").map((p) => ({ id: p.id, text: p.text })) };
}
