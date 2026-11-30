-- 281: Conklin Shows is a travelling carnival, not a park (Carter, 2026-11-30:
-- search should say "fair operator" for the shows). Its pin (61.07, -107.99)
-- was the middle of Canada, a placeholder; travelling shows carry no pin.
-- Safe to run twice.
UPDATE parks SET travel = 1, lat = NULL, lon = NULL WHERE name = 'Conklin Shows' AND COALESCE(travel, 0) = 0;
