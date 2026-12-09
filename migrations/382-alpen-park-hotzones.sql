-- Alpen Park (Canela) and the HotZone family entertainment centres, from
-- Carter's screenshots (2026-12-09: "add alpen park in canela, brazil and hot
-- zone in rio"; then "i'm seeing multiple hot zones so can do more").
-- Neither park is in our Coasterpedia copy, and coasterpedia.net refused the
-- fetch, so the screenshots are the source. Dates only, no stats.
--
-- Alpen Park, Canela (Waze pin for Rod. Arnaldo Oppitz 901): Fogo do Dragão
-- (2012-04-28) and Trenó (2003), the alpine coaster — model 'Alpine', the
-- site's maker-less alpine string.
--
-- HotZone has several malls, so each park carries its city:
--  * HotZone (Rio de Janeiro), inside BarraShopping, formerly Playland Barra
--    (1981-2003). Its two rides were ALREADY here, filed at Terra Encantada:
--    Dragon 6148 (1991 - 2003-03, matches the screenshot's 3/9/2003) and
--    Twister Coaster 6149 (2012, operating; Terra Encantada closed in 2010).
--    Both move; 6149 takes RCDB's "Twisted Coaster" with the old name as an
--    alias, and Dragon's closing date gets its day.
--  * HotZone (Brasília), Park Shopping, formerly Divertlandia (1983-1996):
--    Dragon, "≤ 2006" to "≤ 2012", entered as years.
--  * HotZone (Curitiba), Park Shopping Barigüi: High Voltage (2024-11-18).
--  * HotZone (Porto Alegre), Barra Shopping Sul, formerly MegaZone: an
--    unnamed coaster opening 2026 -> 'Unknown', under construction.
-- Pins for Brasília, Curitiba and Porto Alegre are the malls' positions,
-- estimated; listed in missing-parks.md.

INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES ('Alpen Park', -29.3632, -50.7856, 'Brazil', 0), ('HotZone (Rio de Janeiro)', -22.9999, -43.3605, 'Brazil', 0), ('HotZone (Brasília)', -15.8337, -47.9547, 'Brazil', 0), ('HotZone (Curitiba)', -25.4355, -49.3187, 'Brazil', 0), ('HotZone (Porto Alegre)', -30.0848, -51.2456, 'Brazil', 0)) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('HotZone (Rio de Janeiro)', 'Playland Barra', 'rcdb', date('now')), ('HotZone (Brasília)', 'Divertlandia', 'rcdb', date('now')), ('HotZone (Porto Alegre)', 'MegaZone', 'rcdb', date('now'));

UPDATE coasters SET park = 'HotZone (Rio de Janeiro)', closed = '2003-03-09', closedPrec = 'day' WHERE id = 6148 AND name = 'Dragon' AND park = 'Terra Encantada';

UPDATE coasters SET park = 'HotZone (Rio de Janeiro)', name = 'Twisted Coaster', opened = '2012-07-04', openedPrec = 'day' WHERE id = 6149 AND name = 'Twister Coaster' AND park = 'Terra Encantada';

INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 6149, 'Twister Coaster', 'rcdb', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 6149 AND name = 'Twisted Coaster');

INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Twisted Coaster', json_object('id', 6149, 'from', 'Twister Coaster', 'park', 'HotZone (Rio de Janeiro)') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 6149 AND name = 'Twisted Coaster') AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND json_extract(detail, '$.id') = 6149);

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES ('Fogo do Dragão', 'Alpen Park', 'Steel', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2012, '2012-04-28', 'day', NULL, NULL, 1), ('Trenó', 'Alpen Park', 'Steel', NULL, 'Alpine', NULL, NULL, NULL, NULL, NULL, 2003, '2003', 'year', NULL, NULL, 1), ('Dragon', 'HotZone (Brasília)', 'Steel', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2006, '2006', 'year', '2012', 'year', 1), ('High Voltage', 'HotZone (Curitiba)', 'Steel', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2024, '2024-11-18', 'day', NULL, NULL, 1), ('Unknown', 'HotZone (Porto Alegre)', 'Steel', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2026, '2026', 'year', NULL, NULL, 1)) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park IN ('Alpen Park', 'HotZone (Brasília)', 'HotZone (Curitiba)', 'HotZone (Porto Alegre)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
