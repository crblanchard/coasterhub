-- 2027-01-02, Carter's RCDB screenshots: Happy Track operating since "≤ 2025" (so 2025, the house rule); Night Rescue is
-- a Jinma mine coaster, opening date confirmed.
UPDATE coasters SET yr = 2025, opened = '2025', openedPrec = 'year' WHERE name = 'Happy Track' AND park = 'Oriental Heritage (Jinan)' AND opened IS NULL;
UPDATE coasters SET manu = 'Jinma Rides' WHERE name = 'Night Rescue' AND park = 'Oriental Heritage (Jinan)' AND manu IS NULL;
