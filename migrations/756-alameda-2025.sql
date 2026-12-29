-- 756: Alameda County Fair 2025 taken as the same three as 2024 and 2026 (Carter, 2026-12-29: "2026 and 2024 were the same just do
-- 2025 as that"). Wacky Worm 2025 has a source of its own; the other two are Carter's call. The Wayback Machine has no other years.
UPDATE fair_lineups SET years = REPLACE(years, '2022-2024, 2026', '2022-2026') WHERE fair = 'Alameda County Fair' AND operator = 'Butler Amusements' AND name IN ('Zillerator', 'Dragon Wagon');
