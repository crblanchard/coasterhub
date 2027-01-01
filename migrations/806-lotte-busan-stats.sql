-- Carter's RCDB screenshots, 2027-01-01, of Lotte World Adventure Busan: all four coasters were already here. Blanks only. Giant Splash says 2021-03-31 here
-- and 2022-03-31 there (the park's own opening day): Carter said yes to 2022.
UPDATE coasters SET dur = 53 WHERE id = 3199 AND name = 'Giant Revolution' AND dur IS NULL;
UPDATE coasters SET h = COALESCE(h, 32.8), l = COALESCE(l, 689), inv = COALESCE(inv, 0) WHERE id = 3201 AND name = 'Mysterious Cookie Train' AND (h IS NULL OR l IS NULL OR inv IS NULL);
UPDATE coasters SET opened = '2022-03-31', yr = 2022 WHERE id = 3200 AND name = 'Giant Splash' AND opened = '2021-03-31';
