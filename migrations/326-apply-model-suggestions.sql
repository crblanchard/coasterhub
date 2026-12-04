-- 326: apply Claude's model picks from 325 (Carter, 2026-12-04: "Push all the
-- kiddie/wacky worm/spinner/wild mouse/repeat. Yes changes to models already
-- set too. Everything that you're not confident on 'guess' and leave on
-- sources review"). The 27 left are Wacky Worms by name alone (no layout or
-- product saying so) and a "Mad Mouse" a source calls a Cyclon Coaster; they
-- stay on the Models tab marked "Guess". Model fills get no activity row
-- (filling a field on an existing coaster; CLAUDE.md). Re-run 216 after.
UPDATE model_suggestions SET why = 'Guess: ' || why WHERE coaster_id IN (883,1358,1729,2624,2776,2787,2829,4005,4171,4179,4475,4934,4935,4941,5064,5099,5137,5273,5310,5806,5829,5913,6044,6086,6174,6341,6350) AND why NOT LIKE 'Guess:%';
UPDATE coasters SET model = s.model FROM model_suggestions s WHERE s.coaster_id = coasters.id AND s.why NOT LIKE 'Guess:%' AND coasters.model IS NOT s.model;
DELETE FROM model_suggestions WHERE why NOT LIKE 'Guess:%' AND EXISTS (SELECT 1 FROM coasters c WHERE c.id = model_suggestions.coaster_id AND c.model = model_suggestions.model);
