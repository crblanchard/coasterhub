-- 737: Carter: "No fujin and raijin should be good names" (2026-12-28). Undoes 735's rename of Greenland's two; the
-- colours and Hikoboshi / Orihime stay as search names. The rename rows go: the name riders see never changed.
UPDATE coasters SET name = CASE id WHEN 2223 THEN 'Milky Way (Fujin)' ELSE 'Milky Way (Raijin)' END WHERE id IN (2223, 5706) AND name IN ('Milky Way (Blue)', 'Milky Way (Pink)');

DELETE FROM activity WHERE kind = 'coaster_renamed' AND subject IN ('Milky Way (Blue)', 'Milky Way (Pink)') AND json_extract(detail, '$.id') IN (2223, 5706) AND at >= '2026-12-28';

UPDATE activity SET subject = CASE json_extract(detail, '$.to') WHEN 2223 THEN 'Milky Way (Fujin)' ELSE 'Milky Way (Raijin)' END WHERE kind = 'coaster_merged' AND subject IN ('Milky Way (Blue)', 'Milky Way (Pink)') AND json_extract(detail, '$.to') IN (2223, 5706);

UPDATE coaster_aliases SET former_name = CASE coaster_id WHEN 2223 THEN 'Milky Way (Blue)' ELSE 'Milky Way (Pink)' END WHERE coaster_id IN (2223, 5706) AND note = 'search' AND former_name IN ('Milky Way (Fujin)', 'Milky Way (Raijin)');
