-- 504: Black Anaconda (Noah's Ark Water Park) is a ProSlide water slide, not a
-- roller coaster (Carter, 2026-12-21: "delete this its a water coaster" ...
-- "keep the park because it has the defunct coaster but delete proslide from
-- the site"). It was the only ProSlide row and had no rides, rankings, photos,
-- links or categories. Noah's Ark stays for Go Gator (1990-2012).
-- The same enwiki "Water coaster" list also brought in Across Amazon and
-- Overwater Roller Coaster (Golden Horse): real coasters with a splash, kept.
-- Its Sources review row goes to 'reject' so a re-import does not offer it again.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters WHERE name = 'Black Anaconda' AND park = 'Noah''s Ark Water Park';
UPDATE open_reviews SET decision = 'reject' WHERE kind = 'add' AND source = 'enwiki' AND ref = 'Water coaster (roller coaster)#Black Anaconda#Noah’s Ark Water Park';
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Black Anaconda' AND park = 'Noah''s Ark Water Park');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Black Anaconda' AND park = 'Noah''s Ark Water Park');
DELETE FROM open_matches WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Black Anaconda' AND park = 'Noah''s Ark Water Park');
DELETE FROM coasters WHERE name = 'Black Anaconda' AND park = 'Noah''s Ark Water Park' AND id NOT IN (SELECT coaster_id FROM rides);
