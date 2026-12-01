-- STATUS: run on D1 2026-12-01. The first list of fairs per operator, drafted
-- from the operators' and fairs' own pages, Carnival Warehouse's Top 50 lists,
-- Wikipedia and Coasterpedia, and checked by Carter ("Yeah good for now").
-- Unsure ones he kept: Helm & Sons at Allegan County Fair (one 2024 list) and
-- Todd Armstrong at the Sioux Empire Fair (a 2009 contract). Conklin's CNE run
-- is a past one, so it carries years. The European families with nothing
-- reliable found are left for Carter's screenshots.
-- INSERT OR IGNORE on (operator, fair): a second run adds nothing.
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, added) VALUES
('Butler Amusements', 'California State Fair', 'Sacramento, California', NULL, date('now')),
('Butler Amusements', 'Big Fresno Fair', 'Fresno, California', NULL, date('now')),
('Butler Amusements', 'Alameda County Fair', 'Pleasanton, California', NULL, date('now')),
('Butler Amusements', 'San Mateo County Fair', 'San Mateo, California', NULL, date('now')),
('Butler Amusements', 'Eastern Sierra Tri-County Fair', 'Bishop, California', NULL, date('now')),
('Butler Amusements', 'Glenn County Fair', 'Orland, California', NULL, date('now')),
('Butler Amusements', 'Spokane County Interstate Fair', 'Spokane, Washington', NULL, date('now')),
('Butler Amusements', 'Ostrich Festival', 'Chandler, Arizona', NULL, date('now')),
('Ray Cammack Shows', 'Arizona State Fair', 'Phoenix, Arizona', NULL, date('now')),
('Ray Cammack Shows', 'Los Angeles County Fair', 'Pomona, California', NULL, date('now')),
('Ray Cammack Shows', 'OC Fair', 'Costa Mesa, California', NULL, date('now')),
('Ray Cammack Shows', 'Houston Livestock Show and Rodeo', 'Houston, Texas', NULL, date('now')),
('Ray Cammack Shows', 'Pima County Fair', 'Tucson, Arizona', NULL, date('now')),
('Helm & Sons Amusements', 'California Mid-State Fair', 'Paso Robles, California', NULL, date('now')),
('Helm & Sons Amusements', 'San Bernardino County Fair', 'Victorville, California', NULL, date('now')),
('Helm & Sons Amusements', 'Allegan County Fair', 'Allegan, Michigan', NULL, date('now')),
('Wade Shows', 'Nebraska State Fair', 'Grand Island, Nebraska', NULL, date('now')),
('Wade Shows', 'Oklahoma State Fair', 'Oklahoma City, Oklahoma', NULL, date('now')),
('Wade Shows', 'North Carolina State Fair', 'Raleigh, North Carolina', NULL, date('now')),
('Wade Shows', 'Missouri State Fair', 'Sedalia, Missouri', NULL, date('now')),
('Wade Shows', 'Delaware State Fair', 'Harrington, Delaware', NULL, date('now')),
('Wade Shows', 'South Florida Fair', 'West Palm Beach, Florida', NULL, date('now')),
('Davis Amusement Cascadia', 'Benton Franklin Fair', 'Kennewick, Washington', NULL, date('now')),
('Davis Amusement Cascadia', 'Chelan County Fair', 'Cashmere, Washington', NULL, date('now')),
('Davis Amusement Cascadia', 'Northwest Washington Fair', 'Lynden, Washington', NULL, date('now')),
('Davis Amusement Cascadia', 'Deschutes County Fair', 'Redmond, Oregon', NULL, date('now')),
('Davis Amusement Cascadia', 'Reno Rodeo', 'Reno, Nevada', NULL, date('now')),
('Davis Amusement Cascadia', 'Rhododendron Festival', 'Florence, Oregon', NULL, date('now')),
('Conklin Shows', 'Canadian National Exhibition', 'Toronto, Ontario', '1937–2005', date('now')),
('Todd Armstrong Shows', 'Sioux Empire Fair', 'Sioux Falls, South Dakota', NULL, date('now')),
('Barth Family', 'Oktoberfest', 'Munich', NULL, date('now')),
('Oscar Bruch', 'Oktoberfest', 'Munich', NULL, date('now')),
('Münch Family', 'Oktoberfest', 'Munich', NULL, date('now')),
('Münch Family', 'Frühlingsfest', 'Munich', NULL, date('now')),
('Münch Family', 'Gäubodenvolksfest', 'Straubing', NULL, date('now')),
('Eberhard Family', 'Hamburger Dom', 'Hamburg', NULL, date('now')),
('Eberhard Family', 'Cannstatter Volksfest', 'Stuttgart', NULL, date('now')),
('Eberhard Family', 'Hyde Park Winter Wonderland', 'London', NULL, date('now')),
('Schwerin Family', 'Hamburger Dom', 'Hamburg', NULL, date('now'));
