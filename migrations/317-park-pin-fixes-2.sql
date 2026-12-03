-- 317: four more pins in the wrong state (2026-12-03, Carter: "5 yes please" —
-- a finer pin check than 314's).
--
-- Every park's pin was tested against the real outline of its region (US
-- states from us-atlas, countries from world-atlas, point in polygon). Of the
-- 120 outside, nearly all are coastal parks a few km past a coarse coastline;
-- these four are a same-named town in another state:
--   Crescent Park (East Providence, RI) sat in Riverside, California -> Wikidata (Q5184292 area, 41.7561 -71.3578)
--   Blue Diamond Park (New Castle, DE) sat in New Castle, Pennsylvania -> New Castle, DE (town; estimate)
--   Swatara Park (Middletown, PA) sat in Middletown, Connecticut -> Middletown, PA (town; estimate)
--   Electric Park (Kansas City, MO) sat on the Kansas side -> the second Electric Park, 46th St & The Paseo
-- Left alone: Dreamwood (Crimea; the outline's border, not a wrong pin), Magic
-- Kass (West Bank), Ålandsparken (Åland is Finland).

UPDATE parks SET lat = 41.7561, lon = -71.3578 WHERE name = 'Crescent Park' AND region = 'Rhode Island, US';
UPDATE parks SET lat = 39.6618, lon = -75.5663 WHERE name = 'Blue Diamond Park' AND region = 'Delaware, US';
UPDATE parks SET lat = 40.1998, lon = -76.7311 WHERE name = 'Swatara Park' AND region = 'Pennsylvania, US';
UPDATE parks SET lat = 39.0410, lon = -94.5660 WHERE name = 'Electric Park (Kansas City)' AND region = 'Missouri, US';

-- Familienerlebnis Drachental (Wildschönau, Tyrol) is in Austria; its pin was
-- right and its region said Germany. Found by tools/check-park-pins.mjs, which
-- also covers parks whose travel flag is NULL (the first D1 pass skipped them).
UPDATE parks SET region = 'Austria' WHERE name = 'Familienerlebnis Drachental' AND region = 'Germany';
