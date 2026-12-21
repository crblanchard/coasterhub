-- Python at Playland's Castaway Cove (1996-2015) is the same Pinfari looping
-- coaster that reopened as Loop Roller Coaster at CJ Barrymore's (May 9, 2016)
-- and is now Loop Coaster at Swampy Jack's Wongo Adventure. Coasterpedia's page
-- for the ride says so and names the Python POV, which is why that POV showed
-- on Loop Coaster's page with no Castaway Cove stop listed (Carter, 2026-12-21:
-- "wrong coaster??" ... "yes if you're confident it is").
-- Python joins the group whose home is Loop Coaster (Swampy Jack's), then
-- 223-relocation-stats.sql fills Python's blank stats and model from its rows.

INSERT OR IGNORE INTO same_ride (coaster, ride)
SELECT c.id, h.id FROM coasters c, coasters h
WHERE c.name = 'Python' AND c.park = 'Playland''s Castaway Cove'
  AND h.name = 'Loop Coaster' AND h.park = 'Swampy Jack''s Wongo Adventure';

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '500') FROM coasters h WHERE h.name = 'Loop Coaster' AND h.park = 'Swampy Jack''s Wongo Adventure' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"500"%' AND json_extract(a.detail, '$.ride') = h.id);

-- Python's blank stats and model from the home row (what 223 does, for this row).
UPDATE coasters SET h = COALESCE(h, (SELECT h FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')), s = COALESCE(s, (SELECT s FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')), l = COALESCE(l, (SELECT l FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')), inv = COALESCE(inv, (SELECT inv FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')), dur = COALESCE(dur, (SELECT dur FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')), model = COALESCE(model, (SELECT model FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure')) WHERE name = 'Python' AND park = 'Playland''s Castaway Cove';

-- Now a Pinfari Zyklon, so into the Zyklons category with its other rows.
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.name = 'Python' AND c.park = 'Playland''s Castaway Cove' AND g.name = 'Zyklons';

-- Coasterpedia has it in storage at Swampy Jack's; Carter (2026-12-21): "call it
-- under construction opening 2027".
UPDATE coasters SET yr = 2027, opened = '2027', openedPrec = 'year', closed = NULL, closedPrec = NULL WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure';
