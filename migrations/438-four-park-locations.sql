-- Four parks riders added with no region or pin (Carter, 2026-12-13: "add
-- locations to all the parks that don't have locations"). Every other park
-- without a pin is a travelling fair, which has no fixed place.
--   Antic's Land          family centre on the top floor of Sharjah Mega Mall
--   Fun Works             family centre in Yas Mall, Yas Island, Abu Dhabi
--   Lioran                Le Lioran ski resort, Cantal (the Déval'luge)
--   Magic Planet Sharjah  Magic Planet at City Centre Sharjah (Al Wahda Road);
--                         the chain also has an Al Zahia branch, so this one
--                         is a best guess
-- Wikipedia and Overpass were both refusing requests at the time, so these
-- pins are placed from the malls' known positions and listed as estimates in
-- missing-parks.md. Only blanks are filled; a second run changes nothing.

UPDATE parks SET region = 'United Arab Emirates', lat = 25.3436, lon = 55.4030 WHERE name = 'Antic''s Land' AND lat IS NULL;
UPDATE parks SET region = 'United Arab Emirates', lat = 24.4889, lon = 54.6083 WHERE name = 'Fun Works' AND lat IS NULL;
UPDATE parks SET region = 'France', lat = 45.0872, lon = 2.7461 WHERE name = 'Lioran' AND lat IS NULL;
UPDATE parks SET region = 'United Arab Emirates', lat = 25.3256, lon = 55.3920 WHERE name = 'Magic Planet Sharjah' AND lat IS NULL;
