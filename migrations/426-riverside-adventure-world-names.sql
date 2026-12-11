-- Slogan former names off coasterpedia go (Carter, 2026-12-11, after the
-- Geauga Lake pair). Their plain names, which were not on the list, take
-- their place: Riverside Park (Carter: "keep riverside park as a former
-- name") and Adventure World (Six Flags America, 1992-1998).
DELETE FROM park_aliases WHERE (park = 'Six Flags New England' AND former_name IN ('Riverside - The Great Escape', 'Riverside - The Thrill Park')) OR (park = 'Six Flags America' AND former_name IN ('Adventure World - The Great Escape', 'Adventure World - The Thrill Park'));
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Six Flags New England', 'Riverside Park', 'coasterpedia', date('now') WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'Six Flags New England' AND former_name = 'Riverside Park');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Six Flags America', 'Adventure World', 'coasterpedia', date('now') WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'Six Flags America' AND former_name = 'Adventure World');
