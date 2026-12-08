-- Rides showing as open (closed NULL) whose linked source says defunct /
-- closed / removed (Carter, 2026-12-08: "defunct coasters showing as open").
-- Checked one by one. Left OPEN on purpose:
--   * temporary closures in 2026 (Goliath x2 after the Georgia death, Formula
--     Rossa maintenance, Blackpool Big Dipper incident, Crush's Coaster
--     refurbishment, Georgia Gold Rusher out for 2026) — no SBNO spells;
--   * rebuilds coming back (Wilde Beast, Vilda Musen -> Vildare Musen 2027,
--     Motocoaster -> Lost Mine Mayhem 2027): asked Carter;
--   * mislinks where the source page is an older ride of the same name
--     (Cedar Point Wild Mouse, Thunderbolt, Sydney Big Dipper, Fire In The
--     Hole, Hochschaubahn, Trolls Trollercoaster, Discoveryland, Rungna).
-- Closed here, each with the source's date (last day it ran):
UPDATE coasters SET closed = '2022-11-06', closedPrec = 'day' WHERE id = 1431 AND name = 'Keverbaan' AND closed IS NULL;
UPDATE coasters SET closed = '2021', closedPrec = 'year' WHERE id = 1030 AND name = 'Canobie Corkscrew' AND closed IS NULL;
UPDATE coasters SET closed = '2023', closedPrec = 'year' WHERE id = 1037 AND name = 'Hell Cat' AND closed IS NULL;
UPDATE coasters SET closed = '2024-08-10', closedPrec = 'day' WHERE id = 1537 AND name = 'Scenic Railway' AND park = 'Dreamland' AND closed IS NULL;
UPDATE coasters SET closed = '2025-11-10', closedPrec = 'day' WHERE id = 1647 AND name = 'Kikkerachtbaan' AND closed IS NULL;
UPDATE coasters SET closed = '2025-09-28', closedPrec = 'day' WHERE id IN (1482, 1483) AND park = 'Etnaland' AND closed IS NULL;
UPDATE coasters SET closed = '2023-06-19', closedPrec = 'day' WHERE id = 888 AND name = 'Alpenexpress Enzian' AND closed IS NULL;
UPDATE coasters SET closed = '2024', closedPrec = 'year' WHERE id = 1551 AND name = 'Hornet' AND park = 'Flambards' AND closed IS NULL;
UPDATE coasters SET closed = '2015-09-13', closedPrec = 'day' WHERE id = 2056 AND name = 'Cobra' AND closed IS NULL;
UPDATE coasters SET closed = '2020', closedPrec = 'year' WHERE id = 6460 AND name = 'Python Pit' AND park = 'Go Bananas' AND closed IS NULL;
UPDATE coasters SET closed = '?', closedPrec = 'unknown' WHERE id = 2875 AND name = 'Kombo' AND closed IS NULL;
UPDATE coasters SET closed = '2023-03-05', closedPrec = 'day' WHERE id = 853 AND name = 'Dragon Chinois' AND closed IS NULL;
UPDATE coasters SET closed = '2023', closedPrec = 'year' WHERE id = 930 AND name = 'Dream Hunters Society' AND closed IS NULL;
UPDATE coasters SET closed = '2019', closedPrec = 'year' WHERE id = 932 AND name = 'Scary Toys Factory' AND closed IS NULL;
UPDATE coasters SET closed = '2020-07-04', closedPrec = 'day' WHERE id = 867 AND name = 'Formule 1' AND closed IS NULL;
UPDATE coasters SET closed = '2026-08-30', closedPrec = 'day' WHERE id = 1096 AND name = 'Python Pit' AND park = 'PowerPlay Family Entertainment Center' AND closed IS NULL;
UPDATE coasters SET closed = '2020', closedPrec = 'year' WHERE id = 4636 AND name = 'Surfrider' AND closed IS NULL;
UPDATE coasters SET closed = '2020', closedPrec = 'year' WHERE id = 1718 AND name = 'Tom der Tiger' AND closed IS NULL;
UPDATE coasters SET closed = '2019-09-05', closedPrec = 'day' WHERE id = 5708 AND name = 'Teststrecke' AND closed IS NULL;
-- Ultra Twister ran at Great Adventure 1986-1988 before AstroWorld (1990);
-- the row said opened 1996-06-06 and never closed.
UPDATE coasters SET opened = '1986', openedPrec = 'year', yr = 1986, closed = '1988', closedPrec = 'year' WHERE id = 4562 AND name = 'Ultra Twister' AND closed IS NULL;

-- The other way: rides a source calls under construction / planned that showed
-- as open because they had no date. No date -> 'soon' (Under construction,
-- "Opening soon").
UPDATE coasters SET openedPrec = 'soon' WHERE id IN (2439, 2640, 3418, 4719, 4857, 4890, 4891, 5293, 5859) AND opened IS NULL AND yr IS NULL AND closed IS NULL AND openedPrec IS NULL;
-- Space Mountain: Earthrise is Tokyo Disneyland's NEW Space Mountain (named
-- 2026-08-13, opening 2027); the row carried the old ride's 1983. The old one
-- (1983-04-15 to 2024-07-31) was not on the site; added.
UPDATE coasters SET opened = '2027', openedPrec = 'year', yr = 2027 WHERE id = 3164 AND name = 'Space Mountain: Earthrise' AND opened = '1983';
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Space Mountain', 'Tokyo Disneyland', 'Steel', NULL, NULL, NULL, NULL, NULL, 0, NULL, 1983, '1983-04-15', 'day', '2024-07-31', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Space Mountain' AND park = 'Tokyo Disneyland');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Space Mountain' AND c.park = 'Tokyo Disneyland' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
