-- Carter, 2026-12-24: "make big bend at mid america adventure defunct". Date unknown.
-- Coasterpedia: the Six Flags Over Texas ride (closed 1979-11-25) went there into
-- storage, never operated, and was scrapped by 1989.
UPDATE coasters SET closed = '?', closedPrec = 'unknown', type = 'Steel' WHERE name = 'Big Bend' AND park = 'Mid America Adventure' AND closed IS NULL;
