-- 472: two Sparky's-family names (Carter, 2026-12-14): "taif is Jouri Mall.
-- funtura do the city". Funtura has several parks on RCDB (Thiruvananthapuram,
-- Bangalore, Kochi, Al Khobar, Lucknow), so ours is "Funtura (Kochi)".
-- Both parks are hours old, so no park_renamed rows or new aliases; today's
-- coaster_added rows follow the new names.
UPDATE parks SET name = CASE name WHEN 'Sparky''s (Ta''if)' THEN 'Sparky''s (Jouri Mall, Ta''if)' WHEN 'Funtura' THEN 'Funtura (Kochi)' END WHERE name IN ('Sparky''s (Ta''if)', 'Funtura');
UPDATE coasters SET park = CASE park WHEN 'Sparky''s (Ta''if)' THEN 'Sparky''s (Jouri Mall, Ta''if)' WHEN 'Funtura' THEN 'Funtura (Kochi)' END WHERE park IN ('Sparky''s (Ta''if)', 'Funtura');
UPDATE park_aliases SET park = 'Funtura (Kochi)' WHERE park = 'Funtura';
UPDATE activity SET detail = json_set(detail, '$.park', CASE json_extract(detail, '$.park') WHEN 'Sparky''s (Ta''if)' THEN 'Sparky''s (Jouri Mall, Ta''if)' ELSE 'Funtura (Kochi)' END) WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') IN ('Sparky''s (Ta''if)', 'Funtura');
