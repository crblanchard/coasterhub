-- 483: open-source fills, 2026-12-14 (Carter: "do coasterpedia again ... help me fill in some of this open source").
-- Already run on D1 directly during the session; this file records it and is safe to re-run.
--
-- 1. Models: coasters with no model whose Coasterpedia "product" (or Wikipedia model) names a
--    model the site already stores for that maker, under a different spelling (Swiss Bob ->
--    Intamin Bobsled, ZL42 -> Pinfari Zyklon, Thrust Air -> S&S Launch, Arrow custom loopers ->
--    Arrow Looper). Only blank models are touched. Ambiguous products (Arrow Launched Loop, Schwarzkopf
--    City Jet, Pinfari Z64/Z78, Vekoma MK-700 ...) are left for the Models tab.
UPDATE coasters SET model = 'ART Family Launch' WHERE id IN (3142, 2337) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Arrow Looper' WHERE id IN (4191, 3917, 4149, 4563, 4351, 4552) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Arrow Hyper' WHERE id IN (3882) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Chance Rides Toboggan' WHERE id IN (4756) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Miler Family Coaster' WHERE id IN (5132) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Gerstlauer Spinner' WHERE id IN (6483) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Gerstlauer Infinity' WHERE id IN (1736) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Gosetto Spinning Coaster' WHERE id IN (3084, 2455) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'I.E. Park Drifter' WHERE id IN (2549) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin Bobsled' WHERE id IN (4564, 4257, 4208, 3752, 4205) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin LSM Launch' WHERE id IN (2295, 3345, 4319, 4320) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin Multi Dimension Coaster' WHERE id IN (872) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin Stand-Up' WHERE id IN (1597) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin Accelerator' WHERE id IN (4582) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Intamin Family Coaster' WHERE id IN (4136) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'L&T Wild Mouse' WHERE id IN (6627) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Pinfari Zyklon' WHERE id IN (3444, 2377, 2943, 3309, 4146, 1520) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Premier Launch' WHERE id IN (1080, 4557) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'S&S Launch' WHERE id IN (5087, 4313, 4289, 4358, 4317, 3740) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'S&S Wood' WHERE id IN (757) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'S&S El Loco' WHERE id IN (1092) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'TOGO Looper' WHERE id IN (4367) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Vekoma Wood' WHERE id IN (4633) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Vekoma Flying Dutchman' WHERE id IN (3995) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Vekoma Suspended Family Coaster' WHERE id IN (3099) AND (model IS NULL OR model = '');
UPDATE coasters SET model = 'Zamperla Air Force' WHERE id IN (1350, 4642) AND (model IS NULL OR model = '');
-- Then re-run both statements of 216 (6 ZL Zyklons joined Zyklons, TNT joined Vekoma SFCs).
-- coaster_sources: each model above points at its Coasterpedia page (open_links, source 'coasterpedia').
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT l.coaster_id, 'model', l.source, l.ref FROM open_links l WHERE l.source = 'coasterpedia' AND l.coaster_id IN (3142,2337,4191,3917,4149,4563,4351,4552,3882,4756,5132,6483,1736,3084,2455,2549,4564,4257,4208,3752,4205,2295,3345,4319,4320,872,1597,4582,4136,6627,3444,2377,2943,3309,4146,1520,1080,4557,5087,4313,4289,4358,4317,3740,757,1092,4367,4633,3995,3099,1350,4642) GROUP BY l.coaster_id;

-- 2. Blank stats filled from open_facts earlier the same day (with coaster_sources rows):
--    Dipsy Doodle 6702 inv 0; Bat Coaster 6725 (Nigloland) 65.6 ft / 38 mph / 1148.3 ft / 2 inv;
--    Vliegende Schatkist 6731 20 ft / 24.9 mph / 68.9 ft / 0 inv / 60 s; Spinning Coaster 6755 and
--    TL*3 Coaster 6837 inv 0.
UPDATE coasters SET inv = 0 WHERE id IN (6702, 6755, 6837) AND inv IS NULL;
UPDATE coasters SET h = 65.6, s = 38, l = 1148.3, inv = 2 WHERE id = 6725 AND h IS NULL;
UPDATE coasters SET h = 20, s = 24.9, l = 68.9, inv = 0, dur = 60 WHERE id = 6731 AND h IS NULL;
-- 3. Bare ridden coasters given a Coasterpedia page (open_links + match approve + coaster_sources):
--    Fire In The Hole (Old) 271 opened 1972-04-29; Devil's Den 1040 opened 1968, maker
--    Pretzel Amusement Ride Company; Catapult Falls 823 opened 2024-03-02, Intamin, 55 ft.
-- 4. Wrong match fixed: Coasterpedia "Roller Coaster (Sparky's Hayat)" was linked to Funtura
--    (Kochi) 6779 through the "Sparky's (Kochi)" alias; its open_links/open_facts moved to
--    Sparky's (Hayat Mall, Riyadh) 3884, with open_reviews match reject 6779 / approve 3884.
