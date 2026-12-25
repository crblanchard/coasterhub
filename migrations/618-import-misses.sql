-- 618: Carter, 2026-12-25: "6 yes please", an admin list of coasters riders could not match in Import.
-- STATUS: run on D1 2026-12-25.
-- One row per rider and line. coaster_id is what they picked by hand, NULL when they found nothing.
-- done is when an admin cleared it. Holds only the ride and park text of those lines.
CREATE TABLE IF NOT EXISTS import_misses (user_slug TEXT NOT NULL, k TEXT NOT NULL, name TEXT NOT NULL, park TEXT NOT NULL DEFAULT '', coaster_id INTEGER, at TEXT NOT NULL, done TEXT, PRIMARY KEY (user_slug, k));
