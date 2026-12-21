-- 503: apply the admin page's coaster notes, then drop them (Carter, 2026-12-21:
-- "incorporate any of this stuff that makes sense then delete the notes. i'm
-- not planning on using them for anything").
--
-- Seven notes, all from migration 260 (Hot Go parks, Fushun, China):
--   * Jungle Walk and Mine Train (Hot Go Park - Happy Jungle World): maker and
--     model were a 2013 forum post's expectation of Vekoma rides, never
--     confirmed. NULL beats a guess (CLAUDE.md), so both go, and Jungle Walk
--     leaves the Vekoma SFCs category it joined on that guess.
--   * Forest Slide and Mine Train "standing but not running": already closed,
--     date unknown. Nothing to do.
--   * Hot Go Dreamworld's three unfinished rides: already recorded as opening
--     soon (no dates); the estimated park pin is listed in missing-parks.md.
-- Idempotent: every statement is a no-op on a second run.

UPDATE coasters SET manu = NULL, model = NULL
 WHERE name IN ('Jungle Walk', 'Mine Train') AND park = 'Hot Go Park - Happy Jungle World' AND manu = 'Vekoma';

DELETE FROM clone_members
 WHERE coaster = (SELECT id FROM coasters WHERE name = 'Jungle Walk' AND park = 'Hot Go Park - Happy Jungle World')
   AND group_id = (SELECT id FROM clone_groups WHERE name = 'Vekoma SFCs');

DELETE FROM coaster_notes;
