-- Carter, 2026-12-28, on two adds with no branch (Twist-N-Shout at "Malibu Jack's", Daddy Pig's at "Peppa Pig Theme Park"):
-- "can you make a popup for each of these two people to say 'This credit was logged in your coaster count -- which location did
-- you ride it at?' with a full list", "so next time they log in they get that as a one-time thing and their count updates
-- automatically". One row per rider and coaster; the answer moves the ride (worker placeAnswer). answer: a coaster id, or 0 for not sure.
CREATE TABLE IF NOT EXISTS place_asks (user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, at TEXT NOT NULL, by TEXT, answer INTEGER, answered_at TEXT, PRIMARY KEY (user_slug, coaster_id));
-- Both are held by one rider, loboenlaestepa.
INSERT OR IGNORE INTO place_asks (user_slug, coaster_id, at, by) SELECT DISTINCT r.user_slug, c.id, strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'crblanchard' FROM coasters c JOIN rides r ON r.coaster_id = c.id WHERE (c.name = 'Twist-N-Shout' AND c.park = 'Malibu Jack''s') OR (c.name = 'Daddy Pig''s Roller Coaster' AND c.park = 'Peppa Pig Theme Park');
