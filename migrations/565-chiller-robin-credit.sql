-- 565: the one rider who had The Chiller before 564 split it gets the Robin side too
-- (Carter, 2026-12-24: "give batman and robin guy the other credit too"). Copies their Batman ride,
-- date and added time included. Only adds a row; 564's rider_archive copy covers them.
INSERT INTO rides (user_slug, coaster_id, d, added) SELECT l.user_slug, 7246, l.d, l.added FROM rides l WHERE l.coaster_id = 4557 AND l.user_slug = 'blah312' AND EXISTS (SELECT 1 FROM coasters WHERE id = 7246 AND name = 'Batman and Robin: The Chiller (Robin)') AND NOT EXISTS (SELECT 1 FROM rides x WHERE x.coaster_id = 7246 AND x.user_slug = l.user_slug);
