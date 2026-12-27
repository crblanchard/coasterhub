-- A ride whose year, or month and year, is all the rider knows (Keltan's idea, Carter
-- 2026-12-26: "allow people to choose only date or only year ... Want to make it clean tho").
-- `about` holds '2019' or '2019-06' and `d` stays NULL, so everything that reads `d` as a
-- real day (visits, park days, calendars, streaks) goes on treating the row as undated.
-- Additive: no existing ride changes. A second run answers "duplicate column name", harmless.
ALTER TABLE rides ADD COLUMN about TEXT;
