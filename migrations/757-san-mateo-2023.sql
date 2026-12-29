-- 757: San Mateo County Fair 2023 had Wacky Worm too: the fair's own ride height chart (2023-ride-height-requirements.pdf), which
-- also names Ex-Scream Machine (already in for 2023).
UPDATE fair_lineups SET years = '2023-2024' WHERE fair = 'San Mateo County Fair' AND name = 'Wacky Worm' AND operator = 'Butler Amusements' AND years = '2024';
