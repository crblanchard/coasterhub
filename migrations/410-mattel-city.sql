-- Mattel City (Glendale, Arizona), Carter 2026-12-10:
--   "make all four coasters under construction without a year"
--   "and make it say formerly mattel adventure park"
--
-- The two Hot Wheels coasters had yr 2027 / opened '2027' (year). The park has
-- no opening date (renamed and expanded at IAAPA, November 2026; the city's
-- agreement only requires opening by May 2031), so they join Masters of the
-- Universe and Monster High as announced-with-no-year: opened NULL, yr NULL,
-- openedPrec 'soon' (migration 244), which the site shows as Under
-- construction, "Opening soon".
--
-- Former name: a 'renamed' alias, dated by the November 2026 announcement
-- (AllEars, 2026-11-17). No activity row: the park row itself keeps its name.
-- Idempotent.

UPDATE coasters SET opened = NULL, yr = NULL, openedPrec = 'soon'
 WHERE park = 'Mattel City'
   AND name IN ('Hot Wheels Bone Shaker: The Ultimate Ride', 'Hot Wheels Twin Mill Racer')
   AND closed IS NULL;

INSERT OR IGNORE INTO park_aliases (park, former_name, note, added)
VALUES ('Mattel City', 'Mattel Adventure Park', 'renamed', '2026-11-17');
