-- STATUS: run on D1 2026-12-01 at Carter's ask: "Add La Feria Chapultepec
-- Mágico as a former name for Aztlán Parque Urbano 1992-2019. And Juegos
-- Mecánicos de Chapultepec is a former name from 1964-1999 but you have it
-- listed as a separate park -- delete duplicates from there and move anything
-- over that's not on Aztlán already."
--
-- On 'Juegos Mecánicos de Chapultepec' before this:
--   Cascabel 2.0 (6023)  duplicate of Aztlán's (564). 0 rides. It carried the
--                        relocation link (set 4331: Laser Loop at Kennywood,
--                        Indiana Beach ...), which moves to 564.
--   Quimera (6024)       duplicate of Aztlán's (566), both already in set 1271.
--   Raton Loco (5223)    Allan Herschell, 1964-1992: a different ride from
--                        Aztlán's Reverchon Raton Loco (1999-2019), so it
--                        moves as "Raton Loco (Old)" (the older one gets (Old)).
--   Dragon, Tornado, Unknown (1948): not on Aztlán; they move.
-- The park's years go in park_aliases.note (the site does not show them yet).
-- Matched by name + park; a second run finds nothing to do.

-- duplicates: fill Aztlán's rows, keep the relocation link, drop the copies
UPDATE coasters SET opened = COALESCE(opened, '1994'), openedPrec = COALESCE(openedPrec, 'year'), closedPrec = COALESCE(closedPrec, 'day') WHERE name = 'Cascabel 2.0' AND park = 'Aztlán Parque Urbano';
UPDATE coasters SET closedPrec = COALESCE(closedPrec, 'day') WHERE name = 'Quimera' AND park = 'Aztlán Parque Urbano';
UPDATE OR IGNORE same_ride SET coaster = (SELECT id FROM coasters WHERE name = 'Cascabel 2.0' AND park = 'Aztlán Parque Urbano') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Cascabel 2.0' AND park = 'Juegos Mecánicos de Chapultepec');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', a.name, NULL, json_object('from', j.id, 'to', a.id, 'fromName', j.name, 'park', 'Aztlán Parque Urbano') FROM coasters j JOIN coasters a ON a.name = j.name AND a.park = 'Aztlán Parque Urbano' WHERE j.park = 'Juegos Mecánicos de Chapultepec' AND j.name IN ('Cascabel 2.0', 'Quimera');
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec' AND name IN ('Cascabel 2.0', 'Quimera'));
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec' AND name IN ('Cascabel 2.0', 'Quimera'));
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec' AND name IN ('Cascabel 2.0', 'Quimera'));
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec' AND name IN ('Cascabel 2.0', 'Quimera'));
DELETE FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec' AND name IN ('Cascabel 2.0', 'Quimera') AND id NOT IN (SELECT coaster_id FROM rides);

-- the older Raton Loco gets (Old) before it joins the newer one's park
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Raton Loco (Old)', NULL, json_object('id', id, 'from', 'Raton Loco', 'park', 'Aztlán Parque Urbano') FROM coasters WHERE name = 'Raton Loco' AND park = 'Juegos Mecánicos de Chapultepec';
UPDATE coasters SET name = 'Raton Loco (Old)' WHERE name = 'Raton Loco' AND park = 'Juegos Mecánicos de Chapultepec';

-- the rest move, and the park becomes a former name
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', 'Aztlán Parque Urbano', (SELECT COUNT(*) FROM coasters WHERE park = 'Juegos Mecánicos de Chapultepec'), json_object('from', 'Juegos Mecánicos de Chapultepec') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Juegos Mecánicos de Chapultepec');
UPDATE activity SET detail = json_set(detail, '$.park', 'Aztlán Parque Urbano') WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = 'Juegos Mecánicos de Chapultepec';
UPDATE coasters SET park = 'Aztlán Parque Urbano' WHERE park = 'Juegos Mecánicos de Chapultepec';
UPDATE OR IGNORE park_aliases SET park = 'Aztlán Parque Urbano' WHERE park = 'Juegos Mecánicos de Chapultepec';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Aztlán Parque Urbano', 'Juegos Mecánicos de Chapultepec', '1964–1999', date('now'));
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Aztlán Parque Urbano', 'La Feria Chapultepec Mágico', '1992–2019', date('now'));
DELETE FROM parks WHERE name = 'Juegos Mecánicos de Chapultepec' AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);
