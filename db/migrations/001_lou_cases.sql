-- Homeowner side of Looky Lou. One row per case. Draft for Johnathan's review.
-- Matches the LouCase type in packages/domain/src/lou/engine.ts field for field.
-- Typed client text lives only inside session.answers, verbatim, and is never sent to a model (E25).
-- Retention: delete_after = delivered or closed date + retention_days (730). A nightly job deletes rows past it.

create table lou_cases (
  id               text primary key,
  name             text not null,
  email            text not null,
  stage            text not null check (stage in ('paid','questioning','left_early','core_done','review_ready','delivered','limited_delivered','reopened','closed')),
  session          jsonb not null,
  points           jsonb not null default '[]',
  report           jsonb not null,
  paid_at          timestamptz not null,
  estimate_due_at  timestamptz not null,
  left_early_at    timestamptz,
  core_done        boolean not null default false,
  unsubscribed     boolean not null default false,
  checkin_ticked   boolean not null default false,
  delivered_at     timestamptz,
  pause_shown      boolean not null default false,
  warm_used        text[] not null default '{}',
  sent             text[] not null default '{}',
  review           jsonb,
  notes            jsonb not null default '[]',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  delete_after     timestamptz
);

create index lou_cases_stage_idx on lou_cases (stage);
create index lou_cases_delete_after_idx on lou_cases (delete_after) where delete_after is not null;
