-- 661: Giant Revolution at Lotte World Busan (3199), the first Zamperla Double Heart (Carter's screenshot, 2026-12-26: 164 ft, 68 mph, 1,066 ft,
-- 2 inversions). Zamperla's own figures: 50 m, 110 km/h, 325 m (some coverage says 323). Only blanks are filled. No activity row (stats get none).
UPDATE coasters SET s = COALESCE(s, 68.4), l = COALESCE(l, 1066.3), inv = COALESCE(inv, 2), model = COALESCE(model, 'Zamperla Double Heart') WHERE id = 3199 AND name = 'Giant Revolution';
INSERT OR IGNORE INTO coaster_sources (coaster_id, field, source, ref) VALUES (3199, 's', 'manual', 'zamperla.com'), (3199, 'l', 'manual', 'zamperla.com'), (3199, 'inv', 'manual', 'screenshot'), (3199, 'model', 'manual', 'zamperla.com');
