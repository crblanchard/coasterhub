-- 288: Hala Madrid (Motiongate) is operating (Carter, 2026-11-30: "hala madrid
-- isn't defunct"). It carried closed '?' ("date unknown") from Coasterpedia.
-- Safe to run twice.
UPDATE coasters SET closed = NULL, closedPrec = NULL WHERE name = 'Hala Madrid' AND park = 'Motiongate' AND closed IS NOT NULL;
DELETE FROM coaster_sources WHERE field = 'closed' AND coaster_id = (SELECT id FROM coasters WHERE name = 'Hala Madrid' AND park = 'Motiongate');
