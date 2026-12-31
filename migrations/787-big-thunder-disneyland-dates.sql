-- 787: Disneyland's Big Thunder: the new version carried the original's 1979 opening, so the credit checkbox (785) could not see that a
-- rider's dates fall on both sides of the rebuild (Carter, 2026-12-31: "I don't see the checkbox on thunder mountain disneyland").
-- Closed January 2013, reopened with new track March 17, 2014 (Wikipedia, Disney Parks fandom wiki). The 1979 date goes to the old row.
UPDATE coasters SET opened = '1979-09-02', openedPrec = 'day' WHERE id = 1226 AND name = 'Big Thunder Mountain Railroad (Old)' AND park = 'Disneyland' AND opened IS NULL;
UPDATE coasters SET opened = '2014-03-17', openedPrec = 'day', yr = 2014 WHERE id = 16 AND park = 'Disneyland' AND opened = '1979-09-02';
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) VALUES (16, 'opened', 'manual', NULL), (1226, 'opened', 'manual', NULL);
