-- 322: "Lil'Leaper" and "Little Leaper" at Lakemont Park are one Allan
-- Herschell kiddie coaster (Carter, 2026-12-04: "Yes merge the leapers").
-- Little Leaper keeps the Wikidata link, so it stays; Lil'Leaper gives it its
-- model and becomes a former name. Neither had riders or rankings. Same steps
-- as 320; a second run finds no Lil'Leaper.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'Lil''Leaper', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Little Leaper' AND r.park = 'Lakemont Park' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'Lil''Leaper' AND m.park = 'Lakemont Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Little Leaper', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'Lil''Leaper', 'park', 'Lakemont Park') FROM coasters m, coasters r WHERE m.name = 'Lil''Leaper' AND m.park = 'Lakemont Park' AND r.name = 'Little Leaper' AND r.park = 'Lakemont Park';
UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park') o WHERE coasters.name = 'Little Leaper' AND coasters.park = 'Lakemont Park';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
UPDATE OR IGNORE clone_members SET coaster = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
UPDATE OR IGNORE rider_category_members SET coaster = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Little Leaper' AND park = 'Lakemont Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park');
DELETE FROM coasters WHERE name = 'Lil''Leaper' AND park = 'Lakemont Park' AND id NOT IN (SELECT coaster_id FROM rides);
