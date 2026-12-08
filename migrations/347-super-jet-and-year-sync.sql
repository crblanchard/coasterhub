-- Carter, 2026-12-08, with a screenshot of Super Jet: "correct the backend
-- though so no disagreement with the year thing".
--
-- * 5513 Super Jet (Playcenter São Paulo, 1973-1996) is a Pinfari Zyklon Z64,
--   not a Schwarzkopf. It toured Brazilian fairs and is now Super Jet at
--   Parque Mutirama (2714, running): one ride, with 2714 as the home.
-- * yr is the number the site sorts and filters by; opened is the date it
--   shows. Three rows disagreed (Ratón Loco 1964/1999, Dragon Train 2001/2004,
--   Looping Star 1982/2001) and 400 had a date but no yr. yr now follows the
--   opening date's year everywhere.

UPDATE coasters SET manu = 'Pinfari', model = 'Pinfari Zyklon' WHERE id = 5513 AND name = 'Super Jet' AND manu = 'Schwarzkopf';
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (2714, 2714), (5513, 2714);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '347') FROM coasters h WHERE h.id = 2714 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"347"%');

UPDATE coasters SET yr = CAST(substr(opened, 1, 4) AS INTEGER) WHERE opened GLOB '[12][0-9][0-9][0-9]*' AND (yr IS NULL OR yr <> CAST(substr(opened, 1, 4) AS INTEGER));
