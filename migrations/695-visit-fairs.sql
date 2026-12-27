-- 695: which fair a visit was at (Carter, 2026-12-27: "when people log visits it will say fair not fair operator").
-- A ride only knows its coaster, whose "park" is the operator, so the fair is kept beside it: one row per rider, date
-- (a day, '2019-06' or '2019') and operator. No ride is touched. Written by /log ("Which fair?") and "Add fair" on a visit.
-- If a fair is ever renamed in fair_events/fair_lineups, rename it here too.
CREATE TABLE IF NOT EXISTS visit_fairs (user_slug TEXT NOT NULL, d TEXT NOT NULL, operator TEXT NOT NULL, fair TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (user_slug, d, operator));
