# PHASE 14 — Release audit fixes

- Admin verification queue now exposes the existing signed-document endpoint through a `Hujjatni ko‘rish` action.
- Admin rejection now requires an explicit reason from the UI instead of silently sending a generic reason.
- Admin can use the existing `extra-attempt` endpoint from the verification queue.
- No new database migration was required.

Final production verification still requires running `npm ci`, API build/tests, frontend build, all SQL migrations and an end-to-end PostgreSQL test in the target environment.
