-- 694: San Mateo County Fair 2018 (Carter, 2026-12-27: "June 15 was San Mateo"). The six Butler coasters they logged on June 15, 2018,
-- a day both San Mateo and Alameda were open. Lineup rows only; nobody's rides change.
INSERT INTO fair_lineups (fair, name, operator, coaster_id, years, partial) VALUES
('San Mateo County Fair', 'Ex-Scream Machine', 'Butler Amusements', 176, '2017-2018, 2026', 1),
('San Mateo County Fair', 'Zillerator', 'Butler Amusements', 181, '2013-2014, 2018', 1),
('San Mateo County Fair', 'Pole Position', 'Butler Amusements', 180, '2018', 1),
('San Mateo County Fair', 'Spinning Coaster', 'Butler Amusements', 178, '2018', 1),
('San Mateo County Fair', 'Wacky Worm (yellow track, blue supports)', 'Butler Amusements', 587, '2018', 1),
('San Mateo County Fair', 'Wacky Worm (yellow track, turquoise supports)', 'Butler Amusements', 588, '2018', 1)
ON CONFLICT (fair, name, operator) DO UPDATE SET years = excluded.years, coaster_id = excluded.coaster_id;
