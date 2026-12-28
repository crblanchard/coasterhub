-- Other names riders write for parks and rides we already have, found by replaying the
-- saved import lists (Carter, 2026-12-28: "yes fix all four"). Note 'search': they match
-- an import, and never show as a former name. No rides touched. Safe to run twice.
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added)
SELECT p.name, v.column2, 'search', '2026-12-28' FROM (VALUES
  ('Massachusetts Museum of Contemporary Art', 'MASS MoCA'),
  ('Luna Park (New York)', 'Luna Park in Coney Island'),
  ('Nickelodeon Universe', 'Mall of America'),
  ('Adventuredome', 'Circus Circus Adventure Dome'),
  ('Adventuredome', 'Circus Circus Adventuredome'),
  ('St. Louis'' Incredible Pizza Company', 'Incredible Pizza Company (St. Louis)'),
  ('Oklahoma City''s Incredible Pizza Company', 'Incredible Pizza Company (Oklahoma City)')) v
  JOIN parks p ON p.name = v.column1;
-- Racer 75 ran as Rebel Yell; the sides follow the site's own "[left]" and "[right]" names.
INSERT INTO coaster_aliases (coaster_id, former_name, note, added)
SELECT c.id, v.column3, 'search', '2026-12-28' FROM (VALUES
  ('Racer 75 (South)', 'Kings Dominion', 'Rebel Yell (Left)'),
  ('Racer 75 (North)', 'Kings Dominion', 'Rebel Yell (Right)'),
  ('Thunder Road (North Carolina/Blue)', 'Carowinds', 'NC Thunder Road'),
  ('Thunder Road (South Carolina/Silver)', 'Carowinds', 'SC Thunder Road')) v
  JOIN coasters c ON c.name = v.column1 AND c.park = v.column2
 WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = c.id AND a.former_name = v.column3);
