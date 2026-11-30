-- 277: Chimelong Paradise's shuttle coaster is "W Roller Coaster" (Carter,
-- 2026-11-30). It was the placeholder "Unknown Shuttle Coaster" (Jinma), so no
-- former name is kept; /changes gets a coaster_renamed row. Safe to run twice.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'W Roller Coaster', NULL, json_object('id', id, 'from', 'Unknown Shuttle Coaster', 'park', 'Chimelong Paradise') FROM coasters WHERE name = 'Unknown Shuttle Coaster' AND park = 'Chimelong Paradise';
UPDATE coasters SET name = 'W Roller Coaster' WHERE name = 'Unknown Shuttle Coaster' AND park = 'Chimelong Paradise';
