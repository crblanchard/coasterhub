-- 453: Carter, 2026-12-14 ("yes do that ... hide hollywood action tower as former name").
-- Julianatoren "Unknown" (6476) = Wikidata Q124288848 "Jul's Vlinder", a
-- duplicate of Vlinder (4870). No logs: removed, the add marked rejected.
UPDATE open_reviews SET decision = 'reject', note = 'Jul''s Vlinder @ Julianatoren (duplicate of #4870, removed 2026-12-14)' WHERE kind = 'add' AND source = 'wikidata' AND ref = 'Q124288848';
DELETE FROM clone_members WHERE coaster = 6476;
DELETE FROM coasters WHERE id = 6476 AND name = 'Unknown' AND park = 'Julianatoren' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 6476 AND json_extract(detail, '$.park') = 'Julianatoren' AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 6476);
-- Julianatoren "Roller Coaster" (closed kiddie, from Coasterpedia) is
-- Lieveheersbeestjes, the park's one defunct coaster. No alias: the old name
-- was a placeholder.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Lieveheersbeestjes', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 4869 AND name = 'Roller Coaster' AND park = 'Julianatoren';
UPDATE coasters SET name = 'Lieveheersbeestjes' WHERE id = 4869 AND name = 'Roller Coaster' AND park = 'Julianatoren';
-- Hollywood Tower: "Hollywood Action Tower" kept for search only (note
-- 'search': finds it, never shown as a former name).
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 5764, 'Hollywood Action Tower', 'search', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 5764);
