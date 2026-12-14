-- 485, 2026-12-14. Carter: "yes bring in all three open sources please".
-- Pins: every park pin listed as estimated (missing-parks.md, 469's 105 parks, 476-482)
-- matched against Wikidata's amusement/theme/water parks with coordinates (SPARQL on
-- query.wikidata.org): same name, exactly one candidate within 40 km. 14 hits; the two
-- Six Gun Territory rows matched Willow Grove Park through an alias and were left. Moved:
UPDATE parks SET lat = 10.30633, lon = 76.3993 WHERE name = 'Dream World Water Park';     -- Q141960395, Chalakudy
UPDATE parks SET lat = 57.06583, lon = 12.34333 WHERE name = 'Fun City (Halland)';        -- Q10500070
UPDATE parks SET lat = -8.70251, lon = 115.18477 WHERE name = 'Trans Studio Bali';        -- Q124094163
UPDATE parks SET lat = 44.6228, lon = -1.10591 WHERE name = 'Kid Parc';                   -- Q3196370
UPDATE parks SET lat = 56.66639, lon = 12.81722 WHERE name = 'Halmstad Äventyrsland';     -- Q10516500
UPDATE parks SET lat = 41.3538, lon = -75.7084 WHERE name = 'Rocky Glen';                 -- Q7355788
UPDATE parks SET lat = -33.8012, lon = 150.848 WHERE name = 'Wonderland Sydney';          -- Q8031906
UPDATE parks SET lat = 43.71222, lon = 7.20778 WHERE name = 'Zygo Park';                  -- Q3576402 (Zygofolis)
UPDATE parks SET lat = -6.37566, lon = 106.90174 WHERE name = 'Trans Studio Cibubur';     -- Q66048971
UPDATE parks SET lat = 9.95995, lon = -84.12748 WHERE name = 'Parque Diversiones';        -- Q5391259
UPDATE parks SET lat = 1.37972, lon = 103.955 WHERE name = 'Escape Theme Park';           -- Q5396954
UPDATE parks SET lat = 41.20391, lon = -96.0204 WHERE name = 'Fun-Plex';                  -- Q5508618

-- Ridge Rider (6545) was added 2026-12-08 at a park that had no row, so it showed
-- nowhere. Carter: "ridge rider is a butterfly kinda thing at a park in maidenhead so
-- it's okay". Park added, pin ESTIMATED at Woodlands Park village.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Woodlands Park (Maidenhead)', 51.5045, -0.7400, 'United Kingdom', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Woodlands Park (Maidenhead)');

-- Carter, on the park page's "Formerly Maidenhead Play Area, Woodlands Park, Maidenhead":
-- "remove all former names here please". (Near-copies elsewhere are hidden by
-- app.js parkPastName, not deleted: search and list imports still match on them.)
DELETE FROM park_aliases WHERE park = 'Woodlands Park (Maidenhead)';
