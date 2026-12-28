-- Carter's RCDB screenshots, 2026-12-28, of all four coasters at Oriental Heritage (Ningbo).
-- Parent-Child Roller Coaster is real and separate from the one at Glorious Orient next door ("existed in
-- 2025; it was previously thought a move occurred"), so no same_ride link. Operating since <= 2024 -> 2024.
-- Night Rescue is Jinma Rides ("Golden Horse" is the same company's English name). The other two matched.
UPDATE coasters SET inv = 0, yr = 2024, opened = '2024', openedPrec = 'year' WHERE id = 8178 AND opened IS NULL;
INSERT OR IGNORE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 8178;
UPDATE coasters SET manu = 'Jinma Rides', inv = 0 WHERE id = 6105 AND name = 'Night Rescue' AND manu = 'Golden Horse';
