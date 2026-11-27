# Phase 7 — Achievement badge

## Implemented

- `PERFECT_TEN` is awarded for ten consecutive `CORRECT` answers in a single `MAIN` attempt and within one `Asia/Tashkent` calendar day.
- `WRONG` and `UNANSWERED` break the sequence. `REPLAY` and `VERIFICATION` attempts do not award this badge.
- The badge is awarded once per user. A unique constraint and insert occur in the same answer transaction.
- Achievement records are append-only at the database layer.
- `GET /api/v1/quiz/achievements` returns the user's badges.
- The answer response includes `achievementUnlocked` when a new badge is issued.
- Dashboard displays earned badges and the quiz screen displays immediate unlock feedback.

## Verification performed

- The pure achievement qualification function was compiled with TypeScript and exercised with four deterministic cases: pass, fewer than ten, an incorrect answer, and crossing the Tashkent calendar-day boundary. All four passed.
- Full API build/Jest and Next.js build were not run because `node_modules` is intentionally excluded from the portable ZIP and dependencies were not available in this environment.
- PostgreSQL migration `009_achievements.sql` has not been applied to a live database in this environment.

## Not implemented in this phase

The separate 24-hour daily streak and freeze rules remain blocked by the unresolved product decision in D-012: when a missed streak window is considered missed, and how automatic freeze interacts with the two manual freezes per 15 days. No assumptions were silently added.
