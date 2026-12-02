-- 310: "El Diablo" at PortAventura Park was a blank row (no maker, model or
-- dates) for the same ride as "Diablo - Tren de la Mina", the 1995 Arrow mine
-- train; both riders who had it (hilte, thrillcam) also had the real row.
-- Carter, 2026-12-02: "Yes please merge Diablo and el diablo". The same steps
-- as 306 (what /api/merge does), by name + park: El Diablo becomes a former
-- name, rides/rankings/categories/links move over, each rider keeps one
-- credit, /updates gets a coaster_merged row. A second run finds no El Diablo.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'El Diablo', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Diablo - Tren de la Mina' AND r.park = 'PortAventura Park' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'El Diablo' AND m.park = 'PortAventura Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Diablo - Tren de la Mina', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'El Diablo', 'park', 'PortAventura Park') FROM coasters m, coasters r WHERE m.name = 'El Diablo' AND m.park = 'PortAventura Park' AND r.name = 'Diablo - Tren de la Mina' AND r.park = 'PortAventura Park';
UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park') o WHERE coasters.name = 'Diablo - Tren de la Mina' AND coasters.park = 'PortAventura Park';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
UPDATE OR IGNORE clone_members SET coaster = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
UPDATE OR IGNORE rider_category_members SET coaster = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park');
DELETE FROM coasters WHERE name = 'El Diablo' AND park = 'PortAventura Park' AND id NOT IN (SELECT coaster_id FROM rides);
-- Then (Carter, same night: "remove formerly el diablo i don't think that's
-- right"): the alias goes; El Diablo was a rider's duplicate, not a past name.
DELETE FROM coaster_aliases WHERE former_name = 'El Diablo' AND coaster_id = (SELECT id FROM coasters WHERE name = 'Diablo - Tren de la Mina' AND park = 'PortAventura Park');
