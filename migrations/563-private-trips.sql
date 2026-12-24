-- 563: private trips (Carter, 2026-12-24, a rider's idea: "definitely"). 1 = only
-- the people on the trip can open it, and it stays off /trips and /updates.
-- Every trip so far stays public. Run once: a second run errors "duplicate
-- column", harmlessly.
ALTER TABLE trip_links ADD COLUMN private INTEGER NOT NULL DEFAULT 0;
