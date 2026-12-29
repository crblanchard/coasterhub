-- 748: Bradley Edholm counts Kennywood's Racer (96) and Blackpool's Grand National (997) once each (Carter, 2026-12-29:
-- "Remove Möbius duplicate credits for Bradley"). 733 had ticked both as two. No ride or ranking is touched.
-- To undo: INSERT INTO double_credits (user_slug, coaster_id, two) VALUES ('bedholm', 96, 1), ('bedholm', 997, 1);
DELETE FROM double_credits WHERE user_slug = 'bedholm' AND coaster_id IN (96, 997) AND two = 1;
