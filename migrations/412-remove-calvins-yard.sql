-- Remove the park "Calvin's Yard" (Carter, 2026-12-11: "remove calvin").
-- It has no coasters: its only one, "Goliath*" (6537), was added and then
-- deleted, which left an empty park with no pin. Nothing in park_aliases or
-- park_photo_pick points at it, and no rider has a credit there (credits hang
-- off coasters). Safe to run twice.
DELETE FROM parks WHERE name = 'Calvin''s Yard'
  AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Calvin''s Yard');
