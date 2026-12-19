-- Giant Skyrocket (id 4551) sat at Six Flags AstroWorld as an operating ride
-- (Carter, 2026-12-19, hovering it on the trip map: "Closed"). It never ran
-- there. Wikipedia "Giant Skyrocket" (Wikidata Q25222122, the source that
-- added it): an Ingersoll wooden coaster built for Houston's Venice Park,
-- opened 1924-06-28, ran until the park closed around 1932; rebuilt at
-- Houston's Playland Park, reopened 1941-09-05, and stopped running
-- "sometime between 1962 and 1964" (a rough closing time is its last named
-- year: 1964). The import matched it to AstroWorld because both are in Houston.
--
-- So: a Playland Park (Houston) park (closed 1967; 2525 Murworth Drive, near
-- the Astrodome, pin estimated, listed in missing-parks.md), the coaster moved
-- there with its Playland dates. The Venice Park stop is a park not in the DB:
-- noted in missing-parks.md, not added. Nobody has ridden or ranked it.

INSERT INTO parks (name, lat, lon, region, travel)
SELECT 'Playland Park (Houston)', 29.6890, -95.4160, 'Texas, US', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Playland Park (Houston)');

UPDATE coasters SET park = 'Playland Park (Houston)', opened = '1941-09-05', openedPrec = 'day', yr = 1941,
  closed = '1964', closedPrec = 'year'
WHERE name = 'Giant Skyrocket' AND park = 'Six Flags AstroWorld';

INSERT INTO activity (at, actor, kind, subject, n, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_edited', name, NULL,
  json_object('id', id, 'fields', json_array('park','opened','closed'), 'from', 'Six Flags AstroWorld', 'park', 'Playland Park (Houston)', 'via', 'sql')
FROM coasters WHERE name = 'Giant Skyrocket' AND park = 'Playland Park (Houston)'
  AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_edited' AND detail LIKE '%"Playland Park (Houston)"%');
