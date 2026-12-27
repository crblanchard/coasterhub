-- 674: the coasters jerrykoala added, filled in (Carter, 2026-12-27: "Sort all 7"),
-- plus two they added while that was going on (F1 Coaster, Badaling).
-- Only what a source says; the rest stays blank. No ride is touched.
-- Cliff Carver: Coaster101 (Wiegand, 1.1 miles, 25 mph), campfimfo.com (8.5 min); soft opening 18 Feb 2023,
--   public 24 Feb. Pin: 520 Whitewater Way (Harvest Hosts, Mapcarta).
-- Eagle Coaster: Sunkid's project page (1,700 m, 40 km/h); destinationvancouver.com (July 2021). Pin: OSM.
-- Flying Car: bannister.org, 2019-04-20 (Golden Horse = Jinma family coaster). Opening year unknown. Pin: Wikipedia.
-- Fruit Worm: Elf Amusement Park is inside Jinan Zoo. Pin: Mapcarta and ZooChat, matching the address on Jiluo Road.
-- Gusanito: a wacky worm; Esquilandia runs one at three of its Guatemala City parks and the rider did not
--   say which. Pinned at the one OSM names, in La Aurora Zoo.
-- F1 Coaster: bannister.org, 2023-01-26 (SBF, was a spinner until a normal F1 train came in 2015); 2009.
-- Badaling: only placed. Undersea Adventure (Esplanade) and Corgi Sports Car: nothing found.
UPDATE parks SET region = 'Texas, US', city = 'New Braunfels', lat = 29.86058, lon = -98.15502, travel = 0 WHERE name = 'Camp Fimfo Texas Hill Country' AND lat IS NULL;
UPDATE parks SET region = 'China', city = 'Shanghai', lat = 31.21798, lon = 121.5469, travel = 0 WHERE name = 'Century Park' AND lat IS NULL;
UPDATE parks SET region = 'Canada', city = 'West Vancouver', lat = 49.39317, lon = -123.20967, travel = 0 WHERE name = 'Cypress Mountain' AND lat IS NULL;
UPDATE parks SET region = 'China', city = 'Jinan', lat = 36.70188, lon = 116.98041, travel = 0 WHERE name = 'Elf Amusement Park' AND lat IS NULL;
UPDATE parks SET region = 'Guatemala', city = 'Guatemala City', lat = 14.59951, lon = -90.52573, travel = 0 WHERE name = 'Esquilandia' AND lat IS NULL;
UPDATE parks SET region = 'Qatar', city = 'Doha', lat = 25.25954, lon = 51.44299, travel = 0 WHERE name = 'Gondolania Theme Park' AND lat IS NULL;
UPDATE parks SET region = 'China', city = 'Beijing', lat = 40.3540, lon = 116.0140, travel = 0 WHERE name = 'Great Wall of Badaling' AND lat IS NULL;
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', s = 25, l = 5808, inv = 0, dur = 510, yr = 2023, opened = '2023-02', openedPrec = 'month' WHERE name = 'Cliff Carver' AND park = 'Camp Fimfo Texas Hill Country' AND opened IS NULL;
UPDATE coasters SET manu = 'Sunkid', model = 'Sunkid Alpine', s = 25, l = 5577, inv = 0, yr = 2021, opened = '2021-07', openedPrec = 'month' WHERE name = 'Eagle Coaster' AND park = 'Cypress Mountain' AND opened IS NULL;
UPDATE coasters SET manu = 'Jinma Rides', model = 'Jinma Family Coaster', inv = 0 WHERE name = 'Flying Car' AND park = 'Century Park' AND model IS NULL;
UPDATE coasters SET model = 'Wacky Worm', inv = 0 WHERE name = 'Fruit Worm Coaster' AND park = 'Elf Amusement Park' AND model IS NULL;
UPDATE coasters SET model = 'Wacky Worm', inv = 0 WHERE name = 'Gusanito de Esquilandia' AND park = 'Esquilandia' AND model IS NULL;
UPDATE coasters SET manu = 'SBF Visa', inv = 0, yr = 2009, opened = '2009', openedPrec = 'year' WHERE name = 'F1 Coaster' AND park = 'Gondolania Theme Park' AND opened IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, COUNT(*), json_object('made', 0, 'via', '216') FROM clone_groups g JOIN coasters c ON c.model = 'Wacky Worm' WHERE g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id) GROUP BY g.name;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM clone_groups g JOIN coasters c ON c.model = 'Wacky Worm' WHERE g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
