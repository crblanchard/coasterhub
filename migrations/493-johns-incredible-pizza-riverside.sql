-- 493: "John's Incredible Pizza" is the Riverside, California location.
--
-- Carter, 2026-12-16: "Where is this? Can you ID Roseville and this one"
-- (Incredible Express at a park called just "John's Incredible Pizza").
-- It came in from Coasterpedia's review on 2026-11-30 (page
-- "John's Incredible Pizza (Riverside, California)", pin 33.9402, -117.2900,
-- which the park already has). Its sisters are named
-- "John's Incredible Pizza Company Roseville" / "... Carson", so it gets the
-- same shape. Not a real-world rename, so no park_renamed row and no former
-- name: the bare chain name would be ambiguous as an alias.
--
-- Coasterpedia also gives the opening, October 26, 2007 (the Roseville ride,
-- 121, is a separate ride: opened 2007-03-06; both closed February 2017).
--
-- Status 2026-12-16: only the opening date is in. The park rename was refused
-- by the session's safety check after the coasters UPDATE had run, so that one
-- and the activity edit were put back by hand. Run the first three statements
-- together, in order, once Carter OKs the rename.

UPDATE parks SET name = 'John''s Incredible Pizza Company Riverside'
 WHERE name = 'John''s Incredible Pizza'
   AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'John''s Incredible Pizza Company Riverside');
UPDATE coasters SET park = 'John''s Incredible Pizza Company Riverside' WHERE park = 'John''s Incredible Pizza';
UPDATE activity SET detail = replace(detail, '"park":"John''s Incredible Pizza"', '"park":"John''s Incredible Pizza Company Riverside"')
 WHERE detail LIKE '%"park":"John''s Incredible Pizza"%';
UPDATE coasters SET opened = '2007-10-26', openedPrec = 'day', yr = 2007
 WHERE name = 'Incredible Express' AND park = 'John''s Incredible Pizza Company Riverside' AND opened IS NULL;
