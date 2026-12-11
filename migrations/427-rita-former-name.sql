-- Rita (Alton Towers) was Rita - Queen of Speed (Carter, 2026-12-11). Shown as
-- a former name because isPastName (app.js) now treats "<current> - <subtitle>"
-- as a real past name rather than a spelling of the current one.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Rita - Queen of Speed', 'rcdb', date('now') FROM coasters WHERE name = 'Rita' AND park = 'Alton Towers' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Rita - Queen of Speed');
