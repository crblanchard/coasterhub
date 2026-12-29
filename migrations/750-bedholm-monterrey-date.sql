-- 750: Bradley Edholm's Monterrey street fair Zyklon (7994) gets a date (Carter, 2026-12-29: "Add Monterrey date"). ESTIMATED:
-- 2022-07-21 is the only day they have rides in Monterrey, and Feria Fundidora ran July 1-31 beside Parque Fiesta Aventuras.
-- Fair and operator are unconfirmed, so the park row stays "Unknown Street Fair (Monterrey)". The Mexico City Dragon Wagon (7995)
-- stays undated: October 2021 or December 2026. Undo: UPDATE rides SET d = NULL WHERE user_slug = 'bedholm' AND coaster_id = 7994;
UPDATE rides SET d = '2022-07-21' WHERE user_slug = 'bedholm' AND coaster_id = 7994 AND d IS NULL AND about IS NULL;
