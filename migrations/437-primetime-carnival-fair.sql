-- Primetime Carnival (added from the New parks review, 2026-12-13) is a
-- travelling carnival, not a park (Carter, same day: "make it a fair"). It came
-- in with no region; its pin is in Polk County, Florida. Fills the region only
-- when blank; a second run changes nothing.

UPDATE parks SET travel = 1, region = COALESCE(region, 'Florida, US')
WHERE name = 'Primetime Carnival' AND (travel <> 1 OR region IS NULL);
