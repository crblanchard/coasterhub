-- 599: Carter's RCDB screenshots, 2026-12-24. Crealy was on the site twice: Shark Bay sat alone under "Crealy Adventure Park & Resort" (the name on
-- the screenshots) while Maximus and Twister were at "Crealy Theme Park" (the park's name today, Coasterpedia). One park now, today's name kept.
-- The dropped "Shark Trip" (597) was Shark Bay all along. SBF's four Shark Trips get their model. Adventureland (New York)'s list has one kiddie
-- coaster from 1962-1964, closed by 1980: our Little Dipper, so "Roller Coaster" stays out and Little Dipper gets its closing year.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', 'Crealy Theme Park', (SELECT COUNT(*) FROM coasters WHERE park = 'Crealy Adventure Park & Resort'), json_object('from', 'Crealy Adventure Park & Resort') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Crealy Adventure Park & Resort');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Crealy Theme Park', 'Crealy Adventure Park & Resort', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Crealy Adventure Park & Resort');
UPDATE coasters SET park = 'Crealy Theme Park' WHERE park = 'Crealy Adventure Park & Resort';
DELETE FROM parks WHERE name = 'Crealy Adventure Park & Resort' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
UPDATE coasters SET model = 'SBF Visa Shark Trip' WHERE id IN (3341, 3347, 6081, 6883) AND manu = 'SBF Visa' AND model IS NULL;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Pastil Loco', 'rcdb', date('now') FROM coasters WHERE name = 'Maximus' AND park = 'Crealy Theme Park';
UPDATE coasters SET closed = '1980', closedPrec = 'year' WHERE name = 'Little Dipper' AND park = 'Adventureland (New York)' AND closed = '?';
