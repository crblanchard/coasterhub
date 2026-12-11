-- Take Midnight Showdown (Kentucky Kingdom, opens 2027) out of everyone's
-- counts (Carter, 2026-12-11: "remove midnight showdown from everyone's
-- counts"). Nobody can have ridden it yet. Two riders had it (rcm-2020,
-- pearologist), with no date, most likely from a "Check all" at the park
-- before welcome.html learned to skip unopened rides (2026-12-09).
-- rcm-2020 had also ranked it. Safe to run twice.
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Midnight Showdown' AND park = 'Kentucky Kingdom');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Midnight Showdown' AND park = 'Kentucky Kingdom');
