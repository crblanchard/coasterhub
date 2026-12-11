-- Spin-o-Saurus at Wonderland Amusement Park (Amarillo): dates (Carter, 2026-12-11).
-- Opened: Wonderland announced it as a new ride for its 69th season, which
-- opened Friday 2020-06-19 (myhighplains, themeparkinsider, coasterpedia).
-- Closed: no dated removal found; the same train opened at Zao Island in 2023,
-- so it last ran at Amarillo in 2022 at the latest. Year precision.
UPDATE coasters SET yr = 2020, opened = '2020-06-19', openedPrec = 'day', closed = '2022', closedPrec = 'year'
WHERE name = 'Spin-o-Saurus' AND park = 'Wonderland Amusement Park' AND opened IS NULL;
