-- 216: categories catch up with the coasters added since they were filled
-- (Carter, 2026-11-22: "auto update categories too to include all the new
-- coasters we've added"). A category here IS a model: every coaster carrying
-- the model joins its category, unless it was set aside (category_skipped)
-- or already sits in another one (clone_members.coaster is the primary key,
-- so INSERT OR IGNORE leaves those alone). Batman clones and the Superman
-- flyers are hand-picked B&M Inverts/Flyers, not a whole model, so they are
-- not in the list. Re-run this after any batch of new coasters: it only ever
-- adds what is missing. 67 coasters on its first run.
-- One clone_set row per category that grew, with how many joined, written
-- BEFORE the insert so it can count them (and writes nothing on a re-run).
INSERT INTO activity (at, actor, kind, subject, n, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, COUNT(*), json_object('made', 0, 'via', '216')
FROM (VALUES
  ('Cloud Coasters','Extreme Engineering Cloud Coaster'),('Butterflies','Heege Butterfly'),('Butterflies','Sunkid Butterfly'),('Dragon Wagons','Wisdom Dragon Wagon'),('Go Gators','Wisdom Go Gator'),('Miner Mikes','Wisdom Miner Mike'),
  ('Orient Expresses','Wisdom Orient Express'),('RES Roller Balls','RES Roller Ball'),('S&S FreeSpins','S&S FreeSpin'),
  ('Chance Toboggans','Chance Rides Toboggan'),('SBF Visa Big Airs','SBF Visa Big Air'),('SBF Visa Spinners','SBF Visa Spinner'),('SDC Galaxis','SDC Galaxi'),('Schwarzkopf Jet Stars','Schwarzkopf Jet Star'),
  ('Sky Rocket IIs','Premier Sky Rocket II'),('Vekoma Boomerangs','Vekoma Boomerang'),('TOGO Ultra Twisters','TOGO Ultra Twister'),('Intamin FreeFalls','Intamin FreeFall'),
  ('Zamperla Disk''Os (with hill)','Zamperla Disk''O Coaster'),('Zamperla Disk''Os (no hill)','Zamperla Disk''O'),('Schwarzkopf Bayern Kurves','Schwarzkopf Bayern Kurve'),
  ('MACK PowerSplashes','MACK PowerSplash'),('Maurer SkyLoops','Maurer SkyLoop'),('Schwarzkopf Shuttle Loops','Schwarzkopf Shuttle Loop'),
  ('Intamin Impulses','Intamin Impulse'),('Intamin Mega-Lites','Intamin Mega-Lite'),('Vekoma GIBs','Vekoma Giant Inverted Boomerang'),('Vekoma Invertigos','Vekoma Invertigo'),
  ('Vekoma Family Boomerangs','Vekoma Family Boomerang'),
  ('Vekoma SFCs','Vekoma Suspended Family Coaster'),('Vekoma SLCs','Vekoma Suspended Looping Coaster'),
  ('Wacky Worms','Wacky Worm'),('Zamperla Family Gravity Coasters','Zamperla Family Gravity Coaster'),
  ('Zamperla Volares','Zamperla Volare'),('Zierer Tivolis','Zierer Tivoli'),
  ('Zyklons','Pinfari Zyklon'),('Zyklons','Interpark Zyklon')) r
JOIN clone_groups g ON g.name = r.column1
JOIN coasters c ON c.model = r.column2
WHERE NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id)
  AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id)
GROUP BY g.name;
INSERT OR IGNORE INTO clone_members (coaster, group_id)
SELECT c.id, g.id FROM (VALUES
  ('Cloud Coasters','Extreme Engineering Cloud Coaster'),('Butterflies','Heege Butterfly'),('Butterflies','Sunkid Butterfly'),('Dragon Wagons','Wisdom Dragon Wagon'),('Go Gators','Wisdom Go Gator'),('Miner Mikes','Wisdom Miner Mike'),
  ('Orient Expresses','Wisdom Orient Express'),('RES Roller Balls','RES Roller Ball'),('S&S FreeSpins','S&S FreeSpin'),
  ('Chance Toboggans','Chance Rides Toboggan'),('SBF Visa Big Airs','SBF Visa Big Air'),('SBF Visa Spinners','SBF Visa Spinner'),('SDC Galaxis','SDC Galaxi'),('Schwarzkopf Jet Stars','Schwarzkopf Jet Star'),
  ('Sky Rocket IIs','Premier Sky Rocket II'),('Vekoma Boomerangs','Vekoma Boomerang'),('TOGO Ultra Twisters','TOGO Ultra Twister'),('Intamin FreeFalls','Intamin FreeFall'),
  ('Zamperla Disk''Os (with hill)','Zamperla Disk''O Coaster'),('Zamperla Disk''Os (no hill)','Zamperla Disk''O'),('Schwarzkopf Bayern Kurves','Schwarzkopf Bayern Kurve'),
  ('MACK PowerSplashes','MACK PowerSplash'),('Maurer SkyLoops','Maurer SkyLoop'),('Schwarzkopf Shuttle Loops','Schwarzkopf Shuttle Loop'),
  ('Intamin Impulses','Intamin Impulse'),('Intamin Mega-Lites','Intamin Mega-Lite'),('Vekoma GIBs','Vekoma Giant Inverted Boomerang'),('Vekoma Invertigos','Vekoma Invertigo'),
  ('Vekoma Family Boomerangs','Vekoma Family Boomerang'),
  ('Vekoma SFCs','Vekoma Suspended Family Coaster'),('Vekoma SLCs','Vekoma Suspended Looping Coaster'),
  ('Wacky Worms','Wacky Worm'),('Zamperla Family Gravity Coasters','Zamperla Family Gravity Coaster'),
  ('Zamperla Volares','Zamperla Volare'),('Zierer Tivolis','Zierer Tivoli'),
  ('Zyklons','Pinfari Zyklon'),('Zyklons','Interpark Zyklon')) r
JOIN clone_groups g ON g.name = r.column1
JOIN coasters c ON c.model = r.column2
WHERE NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Roller Skaters are one model in two categories (Carter, 2026-12-29), told apart by length: 207 m is 679 ft, 335 m is 1,099 ft.
-- One with no length waits, to be put in by hand.
INSERT INTO activity (at, actor, kind, subject, n, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, COUNT(*), json_object('made', 0, 'via', '216')
FROM coasters c JOIN clone_groups g ON g.name = CASE WHEN c.l < 900 THEN 'Vekoma Roller Skaters (207m)' ELSE 'Vekoma Roller Skaters (335m)' END
WHERE c.model = 'Vekoma Roller Skater' AND c.l IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id)
  AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id) GROUP BY g.name;
INSERT OR IGNORE INTO clone_members (coaster, group_id)
SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = CASE WHEN c.l < 900 THEN 'Vekoma Roller Skaters (207m)' ELSE 'Vekoma Roller Skaters (335m)' END
WHERE c.model = 'Vekoma Roller Skater' AND c.l IS NOT NULL AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
