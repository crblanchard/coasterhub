-- 402: "Unknown" is not a manufacturer (Carter, 2026-12-10: "whenever
-- manufacturer is unknown please remove"). Coasterpedia infoboxes say
-- manufacturer = Unknown on some pages; the review offered it as a fill and 8
-- rides had taken it. Drop the offers, blank the rides (NULL beats a
-- placeholder). match-sources.py no longer emits them.
DELETE FROM open_facts WHERE field='manu' AND lower(trim(value)) LIKE 'unknown%';
UPDATE coasters SET manu=NULL WHERE lower(trim(manu)) LIKE 'unknown%';
