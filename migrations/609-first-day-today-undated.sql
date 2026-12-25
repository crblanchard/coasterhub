-- Carter, 2026-12-25: "Change everything where a person added a date within 24 hours of
-- registering in the last week to undated please." New riders were filling in old visits as
-- "today" (/log now asks them). Only dates that ARE the day they were saved (a day either side,
-- for time zones): the 3,178 rides those riders gave real past dates (2022 trips) are kept.
-- 109 rides, 16 riders. No ride is removed; the id, coaster and added time all stay.
-- The feed drops a "rides" line by itself once that day is gone (trimLoggedDays).
-- 1. Archive first. To undo: put d back by ride id from rider_archive, why 'before 609'.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 609', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT r.user_slug s FROM rides r JOIN accounts a ON a.slug = r.user_slug WHERE a.created >= '2026-12-18 04:00:00' AND r.added < '2026-12-25T04:30:00Z' AND r.d IS NOT NULL AND julianday(r.added) - julianday(a.created) BETWEEN -0.01 AND 1 AND r.d BETWEEN date(r.added,'-1 day') AND date(r.added,'+1 day')) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive x WHERE x.why = 'before 609' AND x.user_slug = u.s);
-- 2. The dates.
UPDATE rides SET d = NULL WHERE id IN (SELECT r.id FROM rides r JOIN accounts a ON a.slug = r.user_slug WHERE a.created >= '2026-12-18 04:00:00' AND r.added < '2026-12-25T04:30:00Z' AND r.d IS NOT NULL AND julianday(r.added) - julianday(a.created) BETWEEN -0.01 AND 1 AND r.d BETWEEN date(r.added,'-1 day') AND date(r.added,'+1 day')) AND EXISTS (SELECT 1 FROM rider_archive x WHERE x.why = 'before 609' AND x.user_slug = rides.user_slug);
