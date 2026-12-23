-- Rows left under an old username by renames before 2026-12-23, when a rename
-- did not yet move every table (see RIDER_SLUGS in the Worker). Carter: "yes
-- move everything in every instance please". None of the old usernames belongs
-- to anyone now. Pairs from the user_renamed activity rows. A second run finds
-- nothing.
UPDATE OR REPLACE push_tokens SET slug = 'coasterhubofficial' WHERE slug = 'xcpybr' AND NOT EXISTS (SELECT 1 FROM users WHERE slug = 'xcpybr');
UPDATE OR REPLACE recaps SET slug = 'nathansharafian' WHERE slug = 'nathansnewusername' AND NOT EXISTS (SELECT 1 FROM users WHERE slug = 'nathansnewusername');
UPDATE activity SET detail = replace(detail, '"slug":"flyingdino"', '"slug":"maxg"') WHERE instr(detail, '"slug":"flyingdino"') > 0 AND NOT EXISTS (SELECT 1 FROM users WHERE slug = 'flyingdino');
UPDATE open_reviews SET by = 'crblanchard' WHERE by = 'carter' AND NOT EXISTS (SELECT 1 FROM users WHERE slug = 'carter');
UPDATE open_choices SET chosen_by = 'crblanchard' WHERE chosen_by = 'carter' AND NOT EXISTS (SELECT 1 FROM users WHERE slug = 'carter');
-- Today's first rename (coasterhubofficial to xcpybr) reads as a rename to
-- itself, since the second one rewrote its actor. Keep the name it went to.
UPDATE activity SET detail = '{"to":"xcpybr"}' WHERE kind = 'user_renamed' AND subject = 'coasterhubofficial' AND at = '2026-12-23T16:58:37.508Z' AND detail IS NULL;
