-- 636: the four cruise ships (Mardi Gras, Carnival Celebration, Carnival Jubilee, Disney Adventure).
-- Carter, 2026-12-26: "This ride's on a cruise ship we should treat it like a fair", "Disney has one too".
-- They came in with the region "ship" (which counted as a country) and one shared pin in Aarhus.
-- travel = 2 is a ship: everything that treats a fair as having no fixed place treats it the same
-- (no pin, no country), and app.js placeKind labels it "Cruise ship" instead of "Fair operator".
UPDATE parks SET travel = 2, region = NULL, lat = NULL, lon = NULL WHERE region = 'ship';
