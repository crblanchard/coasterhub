-- STATUS: run on D1 2026-12-01 at Carter's go-ahead ("Yes please", on saving
-- /admin's numbers every day so they can be charted later).
-- One row per UTC day, written by the Worker's cron (adminDaily in worker.js):
-- day = 'YYYY-MM-DD', at = when it was taken, data = JSON of every /admin
-- number that day (riders, active day/week/month, credits, rides, days, ranked,
-- follows, follow_someone, have_follower, log_rerides, log_dated,
-- nothing_logged, nothing_ranked, ranked_10, avg_credits, coasters, parks).
-- GET /api/admin/history reads it back. Safe to run twice.
CREATE TABLE IF NOT EXISTS admin_stats (day TEXT PRIMARY KEY, at TEXT NOT NULL, data TEXT NOT NULL);
