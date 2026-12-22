-- 512: Coney Island (Cincinnati)'s Thunderbolt (#3553) and Tornado (#3554) are the New
-- York Coney Island rides filed under the wrong park; both already stand there as
-- #4587 (Steeplechase Park) and #4035 (Luna Park (New York)). Carter, 2026-12-22:
-- "Sure" to removing them. No rides, rankings, aliases, photos or links on either.
-- Also: the 1925 Thunderbolt's maker was Zamperla, from the 2014 ride's Wikidata item
-- (Q17033480, which stays on #366). Blank, and the match rejected for the refresh.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park, 'via', 'sql') FROM coasters a JOIN coasters b ON (a.id = 3553 AND b.id = 4587) OR (a.id = 3554 AND b.id = 4035) WHERE a.park = 'Coney Island (Cincinnati)' AND a.name = b.name;
DELETE FROM coaster_sources WHERE coaster_id IN (3553, 3554) OR (coaster_id = 4587 AND field = 'manu' AND ref = 'Q17033480');
UPDATE coasters SET manu = NULL WHERE id = 4587 AND park = 'Steeplechase Park' AND manu = 'Zamperla';
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('match','wikidata','Q17033480',4587,'reject','the 2014 Zamperla Thunderbolt, not the 1925 one','sql',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
DELETE FROM open_facts WHERE coaster_id = 4587 AND source = 'wikidata' AND ref = 'Q17033480';
DELETE FROM open_links WHERE coaster_id = 4587 AND source = 'wikidata' AND ref = 'Q17033480';
DELETE FROM wd_matches WHERE coaster_id = 4587 AND qid = 'Q17033480';
DELETE FROM coasters WHERE id IN (3553, 3554) AND park = 'Coney Island (Cincinnati)' AND name IN ('Thunderbolt', 'Tornado') AND id NOT IN (SELECT coaster_id FROM rides);
