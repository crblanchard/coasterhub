-- 314: park pins that were in the wrong place (2026-12-02, Carter: "clear the park to-do list").
--
-- The 2026-11-19 closed-coaster pass pinned parks with no source at their TOWN
-- (tools/open-data/park-pins.json, how: town). For these the geocoder picked a
-- same-named town in another state or country: Paragon Park (Hull, MA) sat in
-- Hull, Iowa; Celoron Park (NY) in Jamestown, Virginia; Aberdeen Beach (Scotland)
-- in Essex. Found by flagging every park far from the rest of its region. Each
-- now sits at the right town (still an estimate, so listed in missing-parks.md),
-- or at its Wikidata coordinates where Wikidata has the park (marked WD).
--
-- Five more move a few km to their Wikidata coordinates (name matched, within
-- 40 km of the old pin): Dreamland (Brooklyn), Al-Shallal, Lincoln Park,
-- Adventureland (Addison), White City (Bellingham).
--
-- Mellors Group is a UK travelling showman (Looping Star, Höllenblitz on the
-- road), not a park, and was pinned in Kuwait: travel = 1 with no pin, like
-- the other travelling fairs (migration 130).
--
-- Each UPDATE matches the park by name and its current region, so a second run
-- is a no-op in effect (it sets the same values).

UPDATE parks SET lat = 57.1555, lon = -2.0790 WHERE name = 'Aberdeen Beach Amusements' AND region = 'United Kingdom';
UPDATE parks SET lat = 40.2290, lon = -74.9368 WHERE name = 'Carousel Village at Indian Walk' AND region = 'Pennsylvania, US';
UPDATE parks SET lat = 42.1097, lon = -79.2861 WHERE name = 'Celoron Park' AND region = 'New York, US';                 -- WD
UPDATE parks SET lat = 34.2257, lon = -77.9447 WHERE name = 'Cool World' AND region = 'North Carolina, US';
UPDATE parks SET lat = 41.3826, lon = -76.0249 WHERE name = 'Don Hanson''s Amusement Park' AND region = 'Pennsylvania, US';
UPDATE parks SET lat = 42.2314, lon = -88.5426 WHERE name = 'Donley''s Wild West Town' AND region = 'Illinois, US';
UPDATE parks SET lat = 41.8595, lon = -80.9540 WHERE name = 'Erieview Park' AND region = 'Ohio, US';
UPDATE parks SET lat = 31.5088, lon = -82.8499 WHERE name = 'Holiday Beach' AND region = 'Georgia, US';
UPDATE parks SET lat = 38.2912, lon = -76.6358 WHERE name = 'Leonardtown Volunteer Fire Department' AND region = 'Maryland, US';
UPDATE parks SET lat = 40.0475, lon = -81.3379 WHERE name = 'Paradise Lake' AND region = 'Ohio, US';                    -- WD
UPDATE parks SET lat = 42.2685, lon = -70.8547 WHERE name = 'Paragon Park' AND region = 'Massachusetts, US';             -- WD
UPDATE parks SET lat = 42.8418, lon = -70.8195 WHERE name = 'Pirate''s Fun Park' AND region = 'Massachusetts, US';
UPDATE parks SET lat = 39.9093, lon = -75.3296 WHERE name = 'Playtown Park' AND region = 'Pennsylvania, US';
UPDATE parks SET lat = 42.8495, lon = -73.8790 WHERE name = 'Rexford Park' AND region = 'New York, US';
UPDATE parks SET lat = 38.9047, lon = -104.9770 WHERE name = 'Santa''s Workshop' AND region = 'Colorado, US';            -- WD
UPDATE parks SET lat = 40.0640, lon = -80.7209 WHERE name = 'Wheeling Coney Island Park' AND region = 'West Virginia, US';

UPDATE parks SET lat = 40.574444, lon = -73.976944 WHERE name = 'Dreamland (Brooklyn)' AND region = 'New York, US';      -- WD
UPDATE parks SET lat = 21.567657, lon = 39.111435 WHERE name = 'Al-Shallal Theme Park' AND region = 'Saudi Arabia';     -- WD
UPDATE parks SET lat = 41.6363, lon = -71.0422 WHERE name = 'Lincoln Park' AND region = 'Massachusetts, US';             -- WD
UPDATE parks SET lat = 41.9560, lon = -88.0517 WHERE name = 'Adventureland (Addison)' AND region = 'Illinois, US';       -- WD
UPDATE parks SET lat = 48.766777, lon = -122.414611 WHERE name = 'White City' AND region = 'Washington, US';             -- WD

UPDATE parks SET travel = 1, lat = NULL, lon = NULL WHERE name = 'Mellors Group' AND region = 'United Kingdom';
