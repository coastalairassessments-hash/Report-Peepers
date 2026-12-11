import { POOL_AREAS, type PoolQuestion, type Tier } from "./pool.js";

export type TimeChoice = "quick" | "ten" | "take_your_time";
/** The pool question that asks how much time the client has (E32). */
export const TIME_QUESTION_ID = "s00c";

export interface LouSession {
  time_choice: TimeChoice | null;
  answers: Record<string, string[]>;
}

export const newSession = (): LouSession => ({ time_choice: null, answers: {} });

const TIERS: Record<TimeChoice, Tier> = { quick: 1, ten: 2, take_your_time: 3 };

export function tierFor(choice: TimeChoice): Tier {
  return TIERS[choice];
}

/** Saves the time choice on the session. Allowed at any point; nothing answered is lost (TIM-003). */
export function chooseTime(s: LouSession, choice: TimeChoice): LouSession {
  if (!(choice in TIERS)) throw new Error(`Unknown time choice: ${String(choice)}.`);
  return { ...s, time_choice: choice, answers: { ...s.answers } };
}

/** Saves an answer. An answer needs at least one pick. */
export function answer(s: LouSession, id: string, picks: string[]): LouSession {
  if (picks.length === 0) throw new Error(`An answer for ${id} needs at least one pick.`);
  return { ...s, answers: { ...s.answers, [id]: [...picks] } };
}

const interviewOrder = (a: PoolQuestion, b: PoolQuestion) =>
  POOL_AREAS.indexOf(a.area) - POOL_AREAS.indexOf(b.area) || a.order - b.order;

/**
 * What the client should be asked next, in interview order: unanswered questions at or below the
 * chosen tier. Before a choice, only the opening (everything up to and including the time question).
 * A follow-up shows only after the question that opens it has an answer.
 */
export function visibleQuestions(pool: PoolQuestion[], s: LouSession): PoolQuestion[] {
  const openedBy = new Map<string, string>();
  const byId = new Map(pool.map((q) => [q.id, q]));
  for (const q of pool) for (const o of q.opens ?? []) openedBy.set(o, q.id);
  const opened = (opener: string) => {
    const given = s.answers[opener];
    if (!given) return false;
    const when = byId.get(opener)?.opens_when;
    return when === undefined || given.some((g) => when.includes(g));
  };
  const timeQ = pool.find((q) => q.id === TIME_QUESTION_ID);

  return pool
    .filter((q) => {
      if (s.answers[q.id]) return false;
      const opener = openedBy.get(q.id);
      if (opener !== undefined && !opened(opener)) return false;
      if (s.time_choice === null) {
        return timeQ !== undefined && opener === undefined && interviewOrder(q, timeQ) <= 0;
      }
      return q.id !== TIME_QUESTION_ID && q.tier <= tierFor(s.time_choice);
    })
    .sort(interviewOrder);
}
