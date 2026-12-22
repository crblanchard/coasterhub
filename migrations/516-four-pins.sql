-- Four pins that sat far from the city their sources give, found while adding
-- city names (Carter, 2026-12-22: "Fix the four pins").
--   Mariebergsskogen        was near Ed; Wikidata Q1897573, in Karlstad.
--   West View Park          was near Bellefonte; the park was in West View by
--                           Pittsburgh: same pin as West View Park (Pennsylvania).
--   Fairworld Seaton Carew  was near Crook; Seaton Carew itself (Q7442007). Estimated.
--   Hull Zoological Gardens was in Leicestershire; Spring Bank, Hull. Estimated.
-- Each only moves a pin still at its wrong place, so a re-run does nothing.
UPDATE parks SET lat = 59.36849, lon = 13.48479 WHERE name = 'Mariebergsskogen' AND lat < 59;
UPDATE parks SET lat = 40.51674, lon = -80.03569 WHERE name = 'West View Park' AND lat > 40.9;
UPDATE parks SET lat = 54.6628, lon = -1.18882 WHERE name = 'Fairworld Seaton Carew' AND lon < -1.7;
UPDATE parks SET lat = 53.7497, lon = -0.3585 WHERE name = 'Hull Zoological Gardens' AND lat < 53;
