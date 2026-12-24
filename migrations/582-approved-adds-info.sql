-- 582: matches and stats for the 20 rider adds Carter approved 2026-12-24
-- ("look for matches or additional info on any of those"). Blank fields only; no rides or rankings are touched.
-- SOURCES (RCDB not opened): Scaly Screamer: alpinecoasters.com, Captain Coaster (Wiegand, 2021, 3,800 ft, 25 mph).
-- Hua-Wiecoaster: Wiegand's own reference list (Huayin, 2016, 590 m). Butterfly @ Beverland: opened with the park 14 May 2022
-- (themeparkfreaks, looopings), about 6 m. Mini Cyclone: Coasterpedia's park table (Childress Coaster, Kiddie, 2009).
-- Shark Party: SBF Visa figure 8 spinner (coaster101, POV video); its year has one weak source (2022), left out.
-- Fiesta Express @ Sould Park IS the one now at Festilandia Benidorm (Coasterpedia): closed 2019, opened some time 2009-2011 (left out).
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 3800, s = 25, inv = 0, yr = 2021, opened = '2021', openedPrec = 'year' WHERE name = 'Scaly Screamer' AND park = 'Highlands Outpost' AND manu IS NULL AND opened IS NULL;
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 1935.7, inv = 0, yr = 2016, opened = '2016', openedPrec = 'year' WHERE name = 'Hua-Wiecoaster' AND park = 'Huashan Scenic Spot' AND manu IS NULL AND opened IS NULL;
UPDATE coasters SET h = COALESCE(h, 20), inv = 0, yr = 2022, opened = '2022-05-14', openedPrec = 'day' WHERE name = 'Butterfly' AND park = 'Beverland' AND opened IS NULL;
UPDATE coasters SET manu = 'Childress Coaster', model = 'Kiddie', inv = 0, yr = 2009, opened = '2009', openedPrec = 'year' WHERE name = 'Mini Cyclone' AND park = 'Sandspit Cavendish Beach' AND manu IS NULL AND opened IS NULL;
UPDATE coasters SET manu = 'SBF Visa', model = 'SBF Visa Spinner', inv = 0 WHERE name = 'Shark Party' AND park = 'Track Family Fun Park (Myrtle Beach)' AND manu IS NULL;
UPDATE coasters SET closed = '2019', closedPrec = 'year' WHERE name = 'Fiesta Express' AND park = 'Sould Park' AND closed IS NULL;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c JOIN coasters h ON h.name = 'Fiesta Express' AND h.park = 'Festilandia - Sould Park' WHERE c.name = 'Fiesta Express' AND c.park IN ('Sould Park', 'Festilandia - Sould Park');
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride WHERE ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '582') FROM coasters h WHERE h.name = 'Fiesta Express' AND h.park = 'Festilandia - Sould Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"582"%');
-- The moved ride's stats from its home row (223's rule).
UPDATE coasters SET (h, l, inv, manu, model) = (SELECT o.h, o.l, 0, o.manu, o.model FROM coasters o WHERE o.name = 'Fiesta Express' AND o.park = 'Festilandia - Sould Park') WHERE name = 'Fiesta Express' AND park = 'Sould Park' AND h IS NULL AND manu IS NULL;
-- then 216 (Shark Party joins SBF Visa Spinners).
