-- The two Updates rows saved in the first hour of year-only rides (670) were `credits` rows ("added 7 rides"),
-- which do not merge into the rider's sitting (Carter, 2026-12-26: "Should merge with the other updates item").
-- Rewritten as the `rides` rows the worker saves now. Keltan's was three saves in one row, so it becomes three.
-- Feed only, no rides touched. A second run does nothing: the rows are no longer `credits`.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT v.column1, 'bugmonster1', 'rides', v.column2, v.column3, json_object('rides', v.column3, 'coasters', v.column3, 'newCredits', 0, 'date', NULL, 'about', '2009') FROM (VALUES ('2026-12-27T04:16:11.300Z', 'Disney California Adventure', 2), ('2026-12-27T04:16:40.000Z', 'Disneyland', 4)) v WHERE EXISTS (SELECT 1 FROM activity WHERE id = 12067 AND kind = 'credits');
UPDATE activity SET kind = 'rides', subject = 'Disneyland', n = 1, detail = json_object('rides', 1, 'coasters', 1, 'newCredits', 0, 'date', NULL, 'about', '2004') WHERE id = 12067 AND kind = 'credits';
UPDATE activity SET kind = 'rides', subject = 'Universal Studios Hollywood', detail = json_object('rides', 1, 'coasters', 1, 'newCredits', 0, 'date', NULL, 'about', '2026') WHERE id = 12070 AND kind = 'credits';
