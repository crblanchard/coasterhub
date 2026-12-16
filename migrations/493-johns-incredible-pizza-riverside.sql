-- 493: John's Incredible Pizza locations named "(City)", like the site's other
-- same-name parks ("Woodlands Park (Maidenhead)", "Happy Valley (Shenzhen)").
--
-- Carter, 2026-12-16: "Where is this? Can you ID Roseville and this one"
-- (Incredible Express at a park called just "John's Incredible Pizza"), then
-- "Push it. And do cities in parantheses so be consistent please".
--
--   John's Incredible Pizza                    -> John's Incredible Pizza (Riverside)
--   John's Incredible Pizza Company Roseville  -> John's Incredible Pizza (Roseville)
--   John's Incredible Pizza Company Carson     -> John's Incredible Pizza (Carson)
--
-- The bare one came from Coasterpedia's review on 2026-11-30 (page
-- "John's Incredible Pizza (Riverside, California)", pin 33.9402, -117.2900,
-- already on the park). Our labels, not real-world renames: no park_renamed
-- rows and no former names (Carter: "Remove former names for those bc it's
-- basically the same without the parentheses"; the two INSERTs that added
-- them are gone and the DELETE at the end takes them out of D1).
-- The Tulsa/Memphis/San Antonio/St. Louis "X's Incredible Pizza Company"
-- parks keep their names (Carter: "The other four should stay").
-- No photo picks, galleries, uploads, open_adds or aliases name these parks
-- (checked first). Park row first, then its coasters, then activity details.
--
-- Coasterpedia also gives the Riverside opening, October 26, 2007 (Roseville's
-- Incredible Express, 121, is a separate ride: 2007-03-06; both closed Feb 2017).

UPDATE parks SET name = 'John''s Incredible Pizza (Riverside)' WHERE name = 'John''s Incredible Pizza' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'John''s Incredible Pizza (Riverside)');
UPDATE coasters SET park = 'John''s Incredible Pizza (Riverside)' WHERE park = 'John''s Incredible Pizza';
UPDATE activity SET detail = json_set(detail, '$.park', 'John''s Incredible Pizza (Riverside)') WHERE json_valid(detail) AND json_extract(detail, '$.park') = 'John''s Incredible Pizza';

UPDATE parks SET name = 'John''s Incredible Pizza (Roseville)' WHERE name = 'John''s Incredible Pizza Company Roseville' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'John''s Incredible Pizza (Roseville)');
UPDATE coasters SET park = 'John''s Incredible Pizza (Roseville)' WHERE park = 'John''s Incredible Pizza Company Roseville';
UPDATE activity SET detail = json_set(detail, '$.park', 'John''s Incredible Pizza (Roseville)') WHERE json_valid(detail) AND json_extract(detail, '$.park') = 'John''s Incredible Pizza Company Roseville';

UPDATE parks SET name = 'John''s Incredible Pizza (Carson)' WHERE name = 'John''s Incredible Pizza Company Carson' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'John''s Incredible Pizza (Carson)');
UPDATE coasters SET park = 'John''s Incredible Pizza (Carson)' WHERE park = 'John''s Incredible Pizza Company Carson';
UPDATE activity SET detail = json_set(detail, '$.park', 'John''s Incredible Pizza (Carson)') WHERE json_valid(detail) AND json_extract(detail, '$.park') = 'John''s Incredible Pizza Company Carson';

UPDATE coasters SET opened = '2007-10-26', openedPrec = 'day', yr = 2007 WHERE name = 'Incredible Express' AND park = 'John''s Incredible Pizza (Riverside)' AND opened IS NULL;
DELETE FROM park_aliases WHERE park IN ('John''s Incredible Pizza (Roseville)','John''s Incredible Pizza (Carson)') AND former_name IN ('John''s Incredible Pizza Company Roseville','John''s Incredible Pizza Company Carson');
