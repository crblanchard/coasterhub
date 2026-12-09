-- 388: IAAPA demo coasters say which show in their name (Carter, 2026-12-09: "maybe call
-- them (IAAPA 2026) and similar so when you see it in another list it makes sense").
-- "Star Chaser (2026)" -> "Star Chaser (IAAPA 2026)", and so on for all five. They were
-- added the same day, so the coaster_added rows take the new name rather than a
-- coaster_renamed row each.

UPDATE coasters SET name = replace(name, ' (' || substr(name, -5, 4) || ')', ' (IAAPA ' || substr(name, -5, 4) || ')') WHERE park = 'IAAPA' AND name GLOB '* ([0-9][0-9][0-9][0-9])';
UPDATE activity SET subject = (SELECT c.name FROM coasters c WHERE c.id = json_extract(activity.detail, '$.id')) WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = 'IAAPA';
