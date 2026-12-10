export interface Note { finding_id: string; text: string; at: string; source: "typed" }

export const THANK_YOU_NOTE = "Thank you for telling me. I've saved your note with your review.";

/**
 * Saves the client's "Did I get something wrong?" note. Typed text is kept word for word and never sent to a model (E25).
 * It changes nothing else automatically and no one replies to each note (E28 item 9).
 */
export function addNote(notes: readonly Note[], i: { finding_id: string; text: string; at: string }): { notes: Note[]; reply: string } {
  if (i.finding_id.trim() === "") throw new Error("A note needs a finding.");
  if (i.text.trim() === "") throw new Error("A note cannot be empty.");
  return { notes: [...notes, { finding_id: i.finding_id, text: i.text, at: i.at, source: "typed" }], reply: THANK_YOU_NOTE };
}
