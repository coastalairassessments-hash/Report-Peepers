# 03. Screens (homeowner)
Status: SPEC. No screens are built. Every screen reads from `LouService`; copy comes from data files, never hard-coded.
Mobile first (most homeowners will be on a phone). One thing per screen. No score, grade, or verdict anywhere (C01, C02).

## Rules for every screen
- Plain words. Warm, short, past tense for what the homeowner recalls. Lou says "I", a computer program (GREETING).
- Skip is always allowed. Nothing is required except the time choice.
- The status line shows only one of four values: Received, Reading, Waiting on you, Ready.
- Large tap targets (44 px), readable contrast, full keyboard and screen-reader support, text resizable to 200 percent.
- Typed boxes are plain text, 2,000 characters, no formatting, never echoed back as a point.
- No progress bar that reads as a score. A simple "a few more" is fine.
- Never show: health advice (use the fixed doctor line), other people's data, internal ids.

## Screens
| # | Screen | Purpose | Reads | Writes | Notes |
|---|---|---|---|---|---|
| S1 | Upload | Add the report | none | upload | Spec 02 checks |
| S2 | Quote and pay | Show total, notices, pay | `quoteFee` | payment | Hosted card form |
| S3 | Greeting and time | Lou greeting, three time choices | `nextQuestions` | `chooseTime` | s00a, s00b optional mood, s00c |
| S4 | Question | One question; tap, multi-tap, or typed | `nextQuestions` | `answer` | Warm line appears once, under the answer |
| S5 | Pause | "A few more minutes, or finish later by link?" | `answer.pause` | `replyToPause` | Shown once |
| S6 | Read-back | About six "You told me" lines; Confirm or Fix each | `readBack` | `confirm`, `fix` | Tap answers only |
| S7 | Close | Status line, delivery estimate, thank you | `status` | `finish` | CLOSE_TEXT |
| S8 | Resume | Link from a reminder lands on the next question | `nextQuestions` | `resume` | Case-link token |
| S9 | Review | The layout sections in order | `review` | none | Top questions first; "N more" notice |
| S10 | Reopen | Quote ($0 inside 30 days, $9 after) and pay | `reopenQuote` | payment | After the limited review |
| S11 | Help and privacy | Five privacy lines, health line, contact | `support.ts` | none | Contact address open |
| S12 | Stop reminders | One tap, confirmation | none | `unsubscribed` | Needs an `unsubscribe` operation (API gap, see below) |

## Review page (S9) order, fixed
Your top questions to ask your inspector; More questions you may want to ask; Your marked-up report; What you told me (labelled "Your recollection"); A note you can send your inspector; Thank you; Full detail. Lou never contacts the inspector. The note is for the homeowner to send, copy or print.

## Known gaps the engineer or Cory must close
1. An `unsubscribe` operation is not in the service or API yet (field exists). Add with a test.
2. Check-in email tick box (`checkin_ticked`) has no operation yet.
3. Feedback notes (`feedback.ts`) have no operation yet.
4. Marked-up PDF delivery: the renderer exists (Brick 13); the download link and storage are open.
5. Design: Cory has not seen mock-ups. Recommended next step: wireframes for S3, S4, S6, S9 only.

## Requirements
SCR-001 one question per screen with skip; SCR-002 four-value status line; SCR-003 accessibility; SCR-004 review order fixed (extends LAY-001).
