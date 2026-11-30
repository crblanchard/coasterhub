-- 275: Diggy & Daggy's Tram Coaster takes the "Kiddie" model, as Hoei Sangyo's
-- other kiddie coasters do (Coasterpedia's Tobu Zoo table: type Kiddie).
-- Carter, 2026-11-30: "continue to assign models and categories to rides as
-- you see fit". 216 was re-run the same day (23 rides joined categories).
-- No activity row (filling a field gets none). Safe to run twice.
UPDATE coasters SET model = 'Kiddie' WHERE name = 'Diggy & Daggy''s Tram Coaster' AND park = 'Tobu Zoo' AND model IS NULL;
