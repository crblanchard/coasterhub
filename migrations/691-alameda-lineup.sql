-- 691: Alameda County Fair by year, the US sample (Carter, 2026-12-27: "Show me alameda county fair as a sample"). Butler Amusements' midway.
-- 2026 and 2022: the fair's own ride list and ride-height sheet (Zillerator, Wacky Worm, Dragon Wagon; the 2022 sheet says "proposed").
-- 2025: CarnivalWarehouse names the Wacky Worm. 2013: Danville San Ramon, riders helped off the Zillerator. 2010: CBS / SFGate, Wacky Worm.
-- 2019: Pleasanton Weekly quotes a rider on the Zillerator.
-- Only the Zillerator is linked: Butler has two Wacky Worms and two Dragon Wagons and no source says which came.
INSERT OR IGNORE INTO fair_lineups (fair, name, operator, coaster_id, years, partial) VALUES ('Alameda County Fair', 'Zillerator', 'Butler Amusements', 181, '2013, 2019, 2022, 2026', 1), ('Alameda County Fair', 'Wacky Worm', 'Butler Amusements', NULL, '2010, 2022, 2025-2026', 1), ('Alameda County Fair', 'Dragon Wagon', 'Butler Amusements', NULL, '2022, 2026', 1);
