-- Carter, 2026-12-08: "keep them 2/4 called Fanta Park Glorious Orient and
-- 2/4 are just Glorious Orient ... with city names of course". Ganzhou and
-- Ningbo are Fanta Park Glorious Orient on their own pages; Jining and
-- Hongze are Glorious Orient. 376's rename row for Ganzhou is pointed at the
-- final name rather than adding a second rename the same day, and today's
-- activity rows for the Ningbo park follow it too.
UPDATE parks SET name = 'Fanta Park Glorious Orient (Ganzhou)' WHERE name = 'Glorious Orient (Ganzhou)';
UPDATE coasters SET park = 'Fanta Park Glorious Orient (Ganzhou)' WHERE park = 'Glorious Orient (Ganzhou)';
UPDATE park_aliases SET park = 'Fanta Park Glorious Orient (Ganzhou)' WHERE park = 'Glorious Orient (Ganzhou)';
UPDATE activity SET subject = 'Fanta Park Glorious Orient (Ganzhou)' WHERE kind = 'park_renamed' AND subject = 'Glorious Orient (Ganzhou)';
UPDATE parks SET name = 'Fanta Park Glorious Orient (Ningbo)' WHERE name = 'Glorious Orient (Ningbo)';
UPDATE coasters SET park = 'Fanta Park Glorious Orient (Ningbo)' WHERE park = 'Glorious Orient (Ningbo)';
UPDATE activity SET detail = json_set(detail, '$.park', 'Fanta Park Glorious Orient (Ningbo)') WHERE json_extract(detail, '$.park') = 'Glorious Orient (Ningbo)';
