-- 585: Carter's RCDB screenshots, 2026-12-24, for the approved adds ("first six okay").
-- Shark Party: since 2/2022. Fiesta Express @ Sould Park: opened 2009-2011, so 2009 (the first year named). EuroMir @ Cracow Eye: since
-- 4/8/2023 (pl Wikipedia said 2021); no relocations listed, so it stays apart from Lunapark Robland's. Spinning Racer: 1,378 ft, 37.3 mph,
-- manufactured 2001, so the Bruch years are 2001-2019 (Coasterpedia), not 2000. RCDB dates Lightwater Valley 4/3/2026; the Yorkshire Post ran
-- "first reviews" on 30 March, so 28 March stays.
UPDATE coasters SET yr = 2022, opened = '2022-02', openedPrec = 'month' WHERE name = 'Shark Party' AND park = 'Track Family Fun Park (Myrtle Beach)' AND opened IS NULL;
UPDATE coasters SET yr = 2009, opened = '2009', openedPrec = 'year' WHERE name = 'Fiesta Express' AND park = 'Sould Park' AND opened IS NULL;
UPDATE coasters SET yr = 2023, opened = '2023-04-08', openedPrec = 'day', inv = 0 WHERE name = 'EuroMir' AND park = 'Cracow Eye' AND opened = '2021';
UPDATE coasters SET l = COALESCE(l, 1378), s = COALESCE(s, 37.3) WHERE name = 'Spinning Racer' AND park IN ('Lightwater Valley', 'Fantasy Island (Ingoldmells)', 'Oscar Bruch');
UPDATE coasters SET yr = 2001, opened = '2001', closed = '2019', closedPrec = 'year' WHERE name = 'Spinning Racer' AND park = 'Oscar Bruch' AND opened = '2000' AND closed = '?';
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT id, 'opened', 'manual', 'screenshot (585)' FROM coasters WHERE name = 'EuroMir' AND park = 'Cracow Eye';
