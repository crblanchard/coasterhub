-- STATUS: run on D1 2026-12-01 at Carter's ask ("merge mantis cedar point into
-- rougarou" / "and the ride").
-- Mantis at Cedar Point is Rougarou: the B&M stand-up was rebuilt as a floorless
-- and renamed in 2015. A rider added "Mantis" as its own coaster (no stats) and
-- logged one undated ride on it. This does what /api/merge does, by name + park:
-- Mantis becomes a former name of Rougarou, the ride moves to Rougarou, the
-- rider's two undated Rougarou rows collapse into one credit (the merge's own
-- dedupe: same ride, so one credit, not two), the links and sources move, the
-- empty row goes, and /changes gets a coaster_merged row. Mantis had no
-- rankings, categories or relocation links. A second run finds no Mantis.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'Mantis', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Rougarou' AND r.park = 'Cedar Point' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'Mantis' AND m.park = 'Cedar Point');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Rougarou', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'Mantis', 'park', 'Cedar Point') FROM coasters m, coasters r WHERE m.name = 'Mantis' AND m.park = 'Cedar Point' AND r.name = 'Rougarou' AND r.park = 'Cedar Point';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Rougarou' AND park = 'Cedar Point') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Mantis' AND park = 'Cedar Point');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rougarou' AND park = 'Cedar Point') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rougarou' AND park = 'Cedar Point') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Rougarou' AND park = 'Cedar Point') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Mantis' AND park = 'Cedar Point');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Mantis' AND park = 'Cedar Point');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Mantis' AND park = 'Cedar Point');
DELETE FROM coasters WHERE name = 'Mantis' AND park = 'Cedar Point' AND id NOT IN (SELECT coaster_id FROM rides);
