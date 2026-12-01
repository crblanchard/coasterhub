-- STATUS: run on D1 2026-12-01 at Carter's ask, for a rider who rode the
-- Super Cyclone at the New York State Fair (Syracuse) in 2023 and a Dragon
-- Wagon there "years and years ago": "can you find fair operator? And drop in
-- these two coasters with the fair/operator even if we don't have opening
-- years/stats. Call them Super Cyclone and Dragon Wagon if no detail".
--
-- The operator: Wade Shows has run the NYS Fair midway since 2014 (a 10-year
-- contract, renewed); James E. Strates Shows ran it for decades before that
-- (cnybj.com, wrvo.org, nysfair.ny.gov). Strates is not on the site.
-- Super Cyclone is already there: Wade Shows' Interpark Zyklon (id 4727).
-- Dragon Wagon goes in at Wade Shows with no dates or stats, a Wisdom Dragon
-- Wagon like every other travelling one here, in the Dragon Wagons category.
-- (If the rider's was from the Strates years, it belongs to Strates instead.)
-- Matched by name + park; a second run adds nothing.

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Dragon Wagon', 'Wade Shows', 'Steel', 'Wisdom Rides', 'Wisdom Dragon Wagon', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, 1
WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Dragon Wagon' AND park = 'Wade Shows');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Dragon Wagon' AND c.park = 'Wade Shows' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.name = 'Dragon Wagon' AND c.park = 'Wade Shows' AND g.name = 'Dragon Wagons';
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, added) VALUES ('Wade Shows', 'New York State Fair', 'Syracuse, New York', '2014–', date('now'));
