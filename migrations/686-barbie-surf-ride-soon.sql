-- 686: Carter, 2026-12-27: Mattel City showed "1 operating": "this whole park hasnt opened yet. think there may be some duplicates".
-- Barbie Surf Ride came in with no date and no 'soon', so it read as open. The other four are 'soon' (410). Not a duplicate:
-- Coasterpedia's park page (2026-12-27) lists five coasters, Barbie Surf Ride being the spinning one. No rides on it.
UPDATE coasters SET openedPrec = 'soon' WHERE id = 7051 AND name = 'Barbie Surf Ride' AND park = 'Mattel City' AND opened IS NULL AND openedPrec IS NULL;
