-- 305: Drop the Dip (1907) and the Switchback Railway (1884) showed as
-- operating at Luna Park (formerly "Coney Island (Brooklyn)"); both are long
-- gone (Carter, 2026-12-02: "super closed"). No source closing date here, so
-- "date unknown" per the 2026-11-25 rule. Checked: no other pre-1960 ride
-- with a NULL close is wrongly open.
UPDATE coasters SET closed = '?', closedPrec = 'unknown' WHERE park = 'Luna Park' AND name IN ('Drop the Dip', 'Switchback Railway') AND closed IS NULL;
