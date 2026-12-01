-- STATUS: run on D1 2026-12-01 at Carter's ask ("bakunawa opening date 2027").
-- Bakunawa at Six Flags Great Adventure (MACK Xtreme Spinner) had no opening
-- year, so the site could not show it as Under construction. Future rides get
-- yr = the opening year and opened '2027'/'year' (CLAUDE.md). A date on an
-- existing coaster gets no activity row. Matched by name + park; a second run
-- changes nothing.
UPDATE coasters SET yr = 2027, opened = '2027', openedPrec = 'year' WHERE name = 'Bakunawa' AND park = 'Six Flags Great Adventure' AND opened IS NULL;
