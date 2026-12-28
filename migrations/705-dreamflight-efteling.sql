-- 705: Carter, 2026-12-28: "Dreamflight is at efteling. And should be a 'bonus". Already Bonus (700); it sat at a typo park, "Eftling:". Nobody has it.
-- Opened 1993 (Eftepedia 8 April, nlwiki 9 May: the year). Built by several firms, so no manufacturer. Droomvlucht, its Dutch name, for search only.
UPDATE coasters SET park = 'Efteling', yr = 1993, opened = '1993', openedPrec = 'year' WHERE id = 7764 AND name = 'Dreamflight' AND park = 'Eftling:';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Droomvlucht', 'search', '2026-12-28' FROM coasters WHERE id = 7764 AND name = 'Dreamflight';
UPDATE activity SET detail = json_set(detail, '$.park', 'Efteling') WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 7764 AND json_extract(detail, '$.park') = 'Eftling:';
DELETE FROM parks WHERE name = 'Eftling:' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Eftling:');
