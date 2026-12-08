-- "Log as two credits" for Möbius coasters (Carter, 2026-12-08).
--
-- A Möbius coaster is one continuous track with two stations: Racer
-- (Kennywood), Grand National (Blackpool), Master Thai (Mirabilandia), Nitro
-- (Dennlys Parc). One ride covers half the track. Carter: one coaster, one
-- credit by default, but a rider may tick "Log as two credits", and then ONLY
-- their own stats, total counts and personal ranking list count it twice.
-- Global rankings, a coaster's rider count and site totals stay single.
-- Twisted Colossus and West Coast Racers are left out: one station, and each
-- train runs both halves in a single ride.
--
-- Stored as a per-rider tick (double_credits), not as hidden "Racer (2)"
-- rows: a hidden row would have needed filtering out of every park page,
-- search, map and global list. worker.js doublesOf() counts a tick only while
-- the rider still has a ride on the coaster.
--
-- Grand National was two rows, (Left) 997 and (Right) 1622. Every 1622 rider
-- (lpw, robbinbob, strawberryyam) also has 997, so they are merged into 997
-- "Grand National" and those three get the tick: nobody's count changes.
-- Rankings: strawberryyam had 11/12, lpw 90/91; the 1622 place goes and the
-- rest of the list closes up, so with the tick shown as "#11–12" every
-- number after it reads the same as before.
-- 1622's rides were all undated duplicates of a 997 ride, so they are deleted.
--
-- The ALTER is not repeatable: skip it if `mobius` is already a column.

ALTER TABLE coasters ADD COLUMN mobius INTEGER;

CREATE TABLE IF NOT EXISTS double_credits (user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, PRIMARY KEY (user_slug, coaster_id));

UPDATE coasters SET mobius = 1 WHERE id IN (96, 997, 1629, 2454) AND name IN ('Racer', 'Grand National (Left)', 'Grand National', 'Master Thai', 'Nitro');

INSERT OR IGNORE INTO double_credits (user_slug, coaster_id) SELECT DISTINCT a.user_slug, 997 FROM rides a WHERE a.coaster_id = 997 AND EXISTS (SELECT 1 FROM rides b WHERE b.user_slug = a.user_slug AND b.coaster_id = 1622);

INSERT INTO rides (user_slug, coaster_id, d) SELECT DISTINCT b.user_slug, 997, b.d FROM rides b WHERE b.coaster_id = 1622 AND NOT EXISTS (SELECT 1 FROM rides a WHERE a.user_slug = b.user_slug AND a.coaster_id = 997 AND coalesce(a.d, '') = coalesce(b.d, ''));

UPDATE rankings SET pos = pos - 1 WHERE user_slug IN (SELECT user_slug FROM rankings WHERE coaster_id = 1622) AND user_slug IN (SELECT user_slug FROM rankings WHERE coaster_id = 997) AND pos > (SELECT r.pos FROM rankings r WHERE r.user_slug = rankings.user_slug AND r.coaster_id = 1622);

UPDATE OR IGNORE rankings SET coaster_id = 997 WHERE coaster_id = 1622;

INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 997, name, 'merged', date('now') FROM coasters WHERE id IN (997, 1622) AND name LIKE 'Grand National (%';

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Grand National', NULL, json_object('from', 1622, 'to', 997, 'fromName', name, 'park', park) FROM coasters WHERE id = 1622;

UPDATE coasters SET name = 'Grand National' WHERE id = 997 AND name = 'Grand National (Left)';

DELETE FROM rides WHERE coaster_id = 1622;

DELETE FROM rankings WHERE coaster_id = 1622;

DELETE FROM clone_members WHERE coaster = 1622;

DELETE FROM rider_category_members WHERE coaster = 1622;

DELETE FROM coaster_aliases WHERE coaster_id = 1622;

DELETE FROM open_links WHERE coaster_id = 1622;

DELETE FROM open_matches WHERE coaster_id = 1622;

DELETE FROM coaster_sources WHERE coaster_id = 1622;

DELETE FROM open_reviews WHERE kind = 'match' AND coaster_id = 1622;

DELETE FROM coasters WHERE id = 1622;
