-- 536: remove Perilous Plunge (Knott's Berry Farm, 2000-2012), an Intamin Mega
-- Splash: a shoot-the-chutes water ride, not a coaster (Carter, 2026-12-23:
-- "remove perilous plunge and any other rides of the same model"). The other two
-- of the model, Hydro/Drenched at Oakwood and Pilgrims Plunge at Holiday World,
-- were never on the site. Added 2026 from German Wikipedia's water coaster list.
-- Two riders held it, one undated credit each, both ranked: Keltan (bugmonster1,
-- ranked #228) and Nico (nsan2000, ranked #77). Those go with it, as for
-- Berserker and Tiki Twirl (2026-09-21); the activity row names them, and their
-- lists close up by one. Its open_reviews row stays, so the review won't re-offer it.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'riders', (SELECT json_group_array(json_object('slug', r.user_slug, 'name', u.name, 'rides', 1)) FROM rides r LEFT JOIN users u ON u.slug = r.user_slug WHERE r.coaster_id = c.id), 'rides', (SELECT COUNT(*) FROM rides r WHERE r.coaster_id = c.id)) FROM coasters c WHERE c.name = 'Perilous Plunge' AND c.park = 'Knott''s Berry Farm';
UPDATE rankings SET pos = pos - 1 WHERE pos > (SELECT k.pos FROM rankings k JOIN coasters c ON c.id = k.coaster_id WHERE k.user_slug = rankings.user_slug AND c.name = 'Perilous Plunge' AND c.park = 'Knott''s Berry Farm');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM open_facts WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM open_matches WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm');
DELETE FROM coasters WHERE name = 'Perilous Plunge' AND park = 'Knott''s Berry Farm' AND id NOT IN (SELECT coaster_id FROM rides);
