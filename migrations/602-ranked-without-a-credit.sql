-- 602: Carter, 2026-12-24: "rides need to be pulled from rankings if theyre not on credit list". The site does this itself from now on (worker.js
-- unrankGone). Two riders had one each left over from editing a day: garretnjdevil's Speedway Coaster (#106) and kayden-coasters' Phoenix at
-- Knoebels (#28). Both riders archived first ('before 602 ranked without a credit'). No rides touched.
DELETE FROM rankings WHERE ((user_slug='garretnjdevil' AND coaster_id=1081 AND pos=106) OR (user_slug='kayden-coasters' AND coaster_id=191 AND pos=28)) AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.user_slug=rankings.user_slug AND r.coaster_id=rankings.coaster_id);
-- Then the places below each closed up by one: run once on 2026-12-24, and not repeatable, so it is not kept here as a statement.
