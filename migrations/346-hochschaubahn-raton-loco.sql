-- Third sweep (Carter, 2026-12-08: "please look for more").
--
-- * 1867 Hochschaubahn (Wiener Prater): the row is the ride running since
--   1950 (2 riders), but it had picked up numbers that fit neither version:
--   6.6 ft tall and 1.2 mph. German Wikipedia's infobox gives the 1950 ride
--   15 m and 55 km/h (its 450 m and 3:30 already match this row), and names
--   LaMarcus Thompson only as the builder of the 1909 original, which closed
--   in 1944. So: 49.2 ft, 34.2 mph, maker left blank.
-- * 567 Ratón Loco (Aztlán Parque Urbano): model said "Reverchon Spinner"
--   under maker Allan Herschell. Its source calls it an Allan Herschell wild
--   mouse, a model the site already uses.
-- Stat fixes on existing rides: no activity rows (Carter, 2026-11-05).

UPDATE coasters SET h = 49.2, s = 34.2, manu = NULL WHERE id = 1867 AND name = 'Hochschaubahn' AND h = 6.6;
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT 1867, f, 'dewiki', 'Hochschaubahn' FROM (SELECT 'h' AS f UNION ALL SELECT 's') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 1867 AND h = 49.2);
UPDATE coasters SET model = 'Allan Herschell Wild Mouse' WHERE id = 567 AND model = 'Reverchon Spinner';
