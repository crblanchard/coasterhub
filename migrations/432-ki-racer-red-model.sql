-- The Racer at Kings Island: Blue was model "Racer", Red was "PTC Wood"
-- (Carter, 2026-12-13: "they should be consistent. Either is fine"). "Racer"
-- it is, the model every racing pair on the site uses (Racer 75, Colossus,
-- Kennywood's Racer). Matched by name and park; a second run changes nothing.

UPDATE coasters SET model = 'Racer'
WHERE name = 'The Racer (Red)' AND park = 'Kings Island' AND IFNULL(model, '') <> 'Racer';
