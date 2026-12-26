-- 636: the four cruise ships (Mardi Gras, Carnival Celebration, Carnival Jubilee, Disney Adventure).
-- Carter, 2026-12-26: "This ride's on a cruise ship we should treat it like a fair", "Disney has one too",
-- "Do they have locations like fairs? They should".
-- They came in with the region "ship" (which counted as a country) and one shared pin in Aarhus.
-- travel = 2 is a ship: treated as a fair is (no pin), and app.js placeKind labels it "Cruise ship".
-- Its location is its home port, as a fair's is its home state; the port's town goes in city.
UPDATE parks SET travel = 2, lat = NULL, lon = NULL, region = CASE name WHEN 'Carnival Jubilee' THEN 'Texas, US' WHEN 'Disney Adventure' THEN 'Singapore' ELSE 'Florida, US' END, city = CASE name WHEN 'Mardi Gras' THEN 'Port Canaveral' WHEN 'Carnival Celebration' THEN 'Miami' WHEN 'Carnival Jubilee' THEN 'Galveston' END WHERE region = 'ship' AND name IN ('Mardi Gras', 'Carnival Celebration', 'Carnival Jubilee', 'Disney Adventure');
